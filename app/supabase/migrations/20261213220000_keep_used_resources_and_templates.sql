-- Deleting a resource, or the account that owns it, only leaves the owner's
-- library. A resource still linked to an action or a template stays in the
-- database with no owner, so every use keeps working. An unused one is removed.
-- Deleting an account treats its templates the same way: a template that a
-- project action still uses stays, with no owner. Unused ones are removed.

ALTER TABLE public.resources
  ALTER COLUMN owner_id DROP NOT NULL;
ALTER TABLE public.resources
  DROP CONSTRAINT resources_owner_id_fkey;
ALTER TABLE public.resources
  ADD CONSTRAINT resources_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES public.profiles (id) ON DELETE SET NULL;

ALTER TABLE public.action_templates
  ALTER COLUMN owner_id DROP NOT NULL;
ALTER TABLE public.action_templates
  DROP CONSTRAINT action_templates_owner_id_fkey;
ALTER TABLE public.action_templates
  ADD CONSTRAINT action_templates_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES public.profiles (id) ON DELETE SET NULL;

-- Any owner may remove a resource from their library, even one still used in a
-- project they can no longer edit. Nothing else about the resource changes.
DROP POLICY "Managers can delete resources" ON public.resources;
CREATE POLICY "Owners can delete resources"
  ON public.resources
  FOR DELETE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE FUNCTION private.keep_resource_in_use()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.action_resources
    WHERE resource_id = OLD.id
  ) OR EXISTS (
    SELECT 1
    FROM public.action_template_resources
    WHERE resource_id = OLD.id
  ) THEN
    UPDATE public.resources
    SET owner_id = NULL
    WHERE id = OLD.id;
    RETURN NULL;
  END IF;

  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION private.keep_resource_in_use() FROM PUBLIC, anon;

CREATE TRIGGER resources_keep_in_use
  BEFORE DELETE ON public.resources
  FOR EACH ROW
  EXECUTE FUNCTION private.keep_resource_in_use();

-- Runs before the profile row goes, ahead of the foreign keys that clear the
-- owner on whatever is left. Templates go first so a resource that only an
-- unused template linked counts as unused too.
CREATE FUNCTION private.remove_unused_profile_library()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  DELETE FROM public.action_templates
  WHERE owner_id = OLD.id
    AND NOT EXISTS (
      SELECT 1
      FROM public.actions
      WHERE actions.template_id = action_templates.id
    );

  DELETE FROM public.resources
  WHERE owner_id = OLD.id;

  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION private.remove_unused_profile_library() FROM PUBLIC, anon;

CREATE TRIGGER profiles_remove_unused_library
  BEFORE DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.remove_unused_profile_library();
