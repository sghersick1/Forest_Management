-- Private action templates.
-- A template belongs to its owner. A project action points at one with
-- template_id. While that is set, title, description, and resource links
-- stay locked. Status and feature links stay editable.
-- Deleting a template clears template_id and leaves the copied text and links.

CREATE TABLE public.action_templates (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  edited_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT action_templates_name_not_blank CHECK (char_length(btrim(name)) > 0)
);

CREATE INDEX action_templates_owner_id_idx ON public.action_templates (owner_id);

CREATE TABLE public.action_template_resources (
  template_id bigint NOT NULL REFERENCES public.action_templates (id) ON DELETE CASCADE,
  resource_id bigint NOT NULL REFERENCES public.resources (id) ON DELETE CASCADE,
  PRIMARY KEY (template_id, resource_id)
);

CREATE INDEX action_template_resources_resource_id_idx
  ON public.action_template_resources (resource_id);

ALTER TABLE public.actions
  ADD COLUMN template_id bigint REFERENCES public.action_templates (id) ON DELETE SET NULL;

CREATE INDEX actions_template_id_idx ON public.actions (template_id);

ALTER TABLE public.action_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_template_resources ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.action_templates FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.action_template_resources FROM PUBLIC, anon;
REVOKE ALL ON SEQUENCE public.action_templates_id_seq FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.action_templates TO authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.action_template_resources TO authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.action_templates_id_seq TO authenticated, service_role;

REVOKE UPDATE ON TABLE public.action_templates FROM authenticated;

CREATE POLICY "Owners can view action templates"
  ON public.action_templates
  FOR SELECT
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can insert action templates"
  ON public.action_templates
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can update action templates"
  ON public.action_templates
  FOR UPDATE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can delete action templates"
  ON public.action_templates
  FOR DELETE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can view template resources"
  ON public.action_template_resources
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.action_templates
      WHERE action_templates.id = action_template_resources.template_id
        AND action_templates.owner_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Owners can insert template resources"
  ON public.action_template_resources
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.owns_resource(resource_id))
    AND EXISTS (
      SELECT 1
      FROM public.action_templates
      WHERE action_templates.id = action_template_resources.template_id
        AND action_templates.owner_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Owners can delete template resources"
  ON public.action_template_resources
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.action_templates
      WHERE action_templates.id = action_template_resources.template_id
        AND action_templates.owner_id = (SELECT auth.uid())
    )
  );

-- Lets the template functions rewrite a synced action inside one transaction.
CREATE FUNCTION private.template_write_open()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  SELECT pg_catalog.current_setting('app.template_write', true) = 'on';
$function$;

REVOKE ALL ON FUNCTION private.template_write_open() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.template_write_open() TO authenticated;

CREATE FUNCTION private.guard_synced_action()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF private.template_write_open() THEN
    RETURN NEW;
  END IF;

  IF NEW.template_id IS DISTINCT FROM OLD.template_id
    OR (
      OLD.template_id IS NOT NULL
      AND (
        NEW.name IS DISTINCT FROM OLD.name
        OR NEW.description IS DISTINCT FROM OLD.description
      )
    )
  THEN
    RAISE EXCEPTION 'This action is synced to a template.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.guard_synced_action() FROM PUBLIC, anon;

CREATE TRIGGER actions_guard_synced
  BEFORE UPDATE ON public.actions
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_synced_action();

-- Cascade deletes of a synced action must be allowed to remove its links.
CREATE FUNCTION private.open_template_write_for_action_delete()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  PERFORM pg_catalog.set_config('app.template_write', 'on', true);
  RETURN OLD;
END;
$function$;

CREATE FUNCTION private.close_template_write_for_action_delete()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  PERFORM pg_catalog.set_config('app.template_write', 'off', true);
  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION private.open_template_write_for_action_delete() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.close_template_write_for_action_delete() FROM PUBLIC, anon;

CREATE TRIGGER actions_open_template_write_on_delete
  BEFORE DELETE ON public.actions
  FOR EACH ROW
  EXECUTE FUNCTION private.open_template_write_for_action_delete();

CREATE TRIGGER actions_close_template_write_on_delete
  AFTER DELETE ON public.actions
  FOR EACH ROW
  EXECUTE FUNCTION private.close_template_write_for_action_delete();

CREATE FUNCTION private.guard_synced_action_resource()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  target_action bigint;
  target_project bigint;
  linked_template bigint;
BEGIN
  IF private.template_write_open() THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    target_action := OLD.action_id;
    target_project := OLD.project_id;
  ELSE
    target_action := NEW.action_id;
    target_project := NEW.project_id;
  END IF;

  SELECT actions.template_id
  INTO linked_template
  FROM public.actions
  WHERE actions.id = target_action
    AND actions.project_id = target_project;

  IF linked_template IS NOT NULL THEN
    RAISE EXCEPTION 'This action is synced to a template.' USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.guard_synced_action_resource() FROM PUBLIC, anon;

CREATE TRIGGER action_resources_guard_synced
  BEFORE INSERT OR DELETE ON public.action_resources
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_synced_action_resource();

-- Clears the link before the template row goes away, so each use keeps its text and resources.
CREATE FUNCTION private.detach_template_uses()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  PERFORM pg_catalog.set_config('app.template_write', 'on', true);
  UPDATE public.actions
  SET template_id = NULL
  WHERE template_id = OLD.id;
  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION private.detach_template_uses() FROM PUBLIC, anon;

CREATE TRIGGER action_templates_detach_uses
  BEFORE DELETE ON public.action_templates
  FOR EACH ROW
  EXECUTE FUNCTION private.detach_template_uses();

CREATE FUNCTION private.template_resource_ids(target_template bigint)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  SELECT COALESCE(
    (
      SELECT jsonb_agg(resource_id ORDER BY resource_id)
      FROM public.action_template_resources
      WHERE template_id = target_template
    ),
    '[]'::jsonb
  );
$function$;

REVOKE ALL ON FUNCTION private.template_resource_ids(bigint) FROM PUBLIC, anon;

CREATE FUNCTION private.replace_action_template_links(
  target_project bigint,
  target_action bigint,
  target_template bigint
)
  RETURNS void
  LANGUAGE plpgsql
  VOLATILE
  SET search_path TO ''
  AS $function$
BEGIN
  DELETE FROM public.action_resources
  WHERE action_id = target_action
    AND project_id = target_project;

  INSERT INTO public.action_resources (action_id, project_id, resource_id)
  SELECT target_action, target_project, resource_id
  FROM public.action_template_resources
  WHERE template_id = target_template;
END;
$function$;

REVOKE ALL ON FUNCTION private.replace_action_template_links(bigint, bigint, bigint) FROM PUBLIC, anon;

CREATE FUNCTION private.create_action_template(
  target_project bigint,
  target_action bigint
)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  actor uuid;
  action_row public.actions;
  created public.action_templates;
  resource_ids jsonb;
BEGIN
  actor := auth.uid();
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Not signed in.' USING ERRCODE = '42501';
  END IF;

  IF NOT (SELECT private.can_edit_project(target_project)) THEN
    RAISE EXCEPTION 'You cannot edit this project.' USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO action_row
  FROM public.actions
  WHERE id = target_action
    AND project_id = target_project;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Action not found.' USING ERRCODE = 'P0002';
  END IF;

  IF action_row.template_id IS NOT NULL THEN
    RAISE EXCEPTION 'Action is already synced.' USING ERRCODE = '42501';
  END IF;

  IF NOT (
    (char_length(btrim(action_row.name)) > 0 AND action_row.name <> 'Untitled action')
    OR char_length(btrim(action_row.description)) > 0
    OR EXISTS (
      SELECT 1
      FROM public.action_resources
      WHERE action_id = target_action
        AND project_id = target_project
    )
  ) THEN
    RAISE EXCEPTION 'Action is blank.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.action_templates (owner_id, name, description)
  VALUES (actor, action_row.name, action_row.description)
  RETURNING * INTO created;

  INSERT INTO public.action_template_resources (template_id, resource_id)
  SELECT created.id, resources.id
  FROM public.action_resources
  JOIN public.resources
    ON resources.id = action_resources.resource_id
  WHERE action_resources.action_id = target_action
    AND action_resources.project_id = target_project
    AND resources.owner_id = actor;

  PERFORM pg_catalog.set_config('app.template_write', 'on', true);
  PERFORM private.replace_action_template_links(target_project, target_action, created.id);

  UPDATE public.actions
  SET
    template_id = created.id,
    edited_at = pg_catalog.now()
  WHERE id = target_action
    AND project_id = target_project;

  resource_ids := private.template_resource_ids(created.id);

  RETURN jsonb_build_object(
    'id', created.id,
    'name', created.name,
    'description', created.description,
    'edited_at', created.edited_at,
    'use_count', 1,
    'resource_count', jsonb_array_length(resource_ids),
    'resource_ids', resource_ids
  );
END;
$function$;

CREATE FUNCTION private.apply_action_template(
  target_project bigint,
  target_action bigint,
  target_template bigint
)
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  actor uuid;
  template_row public.action_templates;
  edited timestamptz;
  resource_ids jsonb;
BEGIN
  actor := auth.uid();
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Not signed in.' USING ERRCODE = '42501';
  END IF;

  IF NOT (SELECT private.can_edit_project(target_project)) THEN
    RAISE EXCEPTION 'You cannot edit this project.' USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO template_row
  FROM public.action_templates
  WHERE id = target_template
    AND owner_id = actor;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Template not found.' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.actions
    WHERE id = target_action
      AND project_id = target_project
  ) THEN
    RAISE EXCEPTION 'Action not found.' USING ERRCODE = 'P0002';
  END IF;

  edited := pg_catalog.now();
  PERFORM pg_catalog.set_config('app.template_write', 'on', true);
  PERFORM private.replace_action_template_links(target_project, target_action, template_row.id);

  UPDATE public.actions
  SET
    name = template_row.name,
    description = template_row.description,
    template_id = template_row.id,
    edited_at = edited
  WHERE id = target_action
    AND project_id = target_project;

  resource_ids := private.template_resource_ids(template_row.id);

  RETURN jsonb_build_object(
    'name', template_row.name,
    'description', template_row.description,
    'edited_at', edited,
    'template_id', template_row.id,
    'resource_ids', resource_ids
  );
END;
$function$;

CREATE FUNCTION private.unsync_action(
  target_project bigint,
  target_action bigint
)
  RETURNS void
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in.' USING ERRCODE = '42501';
  END IF;

  IF NOT (SELECT private.can_edit_project(target_project)) THEN
    RAISE EXCEPTION 'You cannot edit this project.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.actions
    WHERE id = target_action
      AND project_id = target_project
      AND template_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Action is not synced.' USING ERRCODE = 'P0002';
  END IF;

  PERFORM pg_catalog.set_config('app.template_write', 'on', true);

  UPDATE public.actions
  SET template_id = NULL
  WHERE id = target_action
    AND project_id = target_project;
END;
$function$;

CREATE FUNCTION private.delete_action_template(target_template bigint)
  RETURNS void
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  actor uuid;
BEGIN
  actor := auth.uid();
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Not signed in.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.action_templates
  WHERE id = target_template
    AND owner_id = actor;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Template not found.' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

-- Rewrites every still-synced use. Refuses when any use sits in a project the owner cannot edit.
CREATE FUNCTION private.update_action_template(
  target_template bigint,
  template_name text,
  template_description text,
  template_resource_ids bigint[]
)
  RETURNS void
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  actor uuid;
  next_name text;
  next_description text;
  owned_ids bigint[];
BEGIN
  actor := auth.uid();
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Not signed in.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.action_templates
    WHERE id = target_template
      AND owner_id = actor
  ) THEN
    RAISE EXCEPTION 'Template not found.' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.actions
    WHERE template_id = target_template
      AND NOT private.can_edit_project(project_id)
  ) THEN
    RAISE EXCEPTION 'Template is used on a project you cannot edit.' USING ERRCODE = '42501';
  END IF;

  next_name := btrim(template_name);
  IF char_length(next_name) = 0 THEN
    RAISE EXCEPTION 'Template name is required.' USING ERRCODE = '22023';
  END IF;

  next_description := COALESCE(template_description, '');

  SELECT COALESCE(array_agg(DISTINCT resource_id), ARRAY[]::bigint[])
  INTO owned_ids
  FROM unnest(COALESCE(template_resource_ids, ARRAY[]::bigint[])) AS resource_id;

  IF EXISTS (
    SELECT 1
    FROM unnest(owned_ids) AS resource_id
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.resources
      WHERE resources.id = resource_id
        AND resources.owner_id = actor
    )
  ) THEN
    RAISE EXCEPTION 'Resource is not in your library.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.action_templates
  SET
    name = next_name,
    description = next_description,
    edited_at = pg_catalog.now()
  WHERE id = target_template
    AND owner_id = actor;

  DELETE FROM public.action_template_resources
  WHERE template_id = target_template;

  INSERT INTO public.action_template_resources (template_id, resource_id)
  SELECT target_template, resource_id
  FROM unnest(owned_ids) AS resource_id;

  PERFORM pg_catalog.set_config('app.template_write', 'on', true);

  UPDATE public.actions
  SET
    name = next_name,
    description = next_description,
    edited_at = pg_catalog.now()
  WHERE template_id = target_template;

  DELETE FROM public.action_resources AS link
  USING public.actions
  WHERE link.action_id = actions.id
    AND link.project_id = actions.project_id
    AND actions.template_id = target_template;

  INSERT INTO public.action_resources (action_id, project_id, resource_id)
  SELECT actions.id, actions.project_id, resource_id
  FROM public.actions
  CROSS JOIN unnest(owned_ids) AS resource_id
  WHERE actions.template_id = target_template;
END;
$function$;

CREATE FUNCTION public.list_action_templates()
  RETURNS TABLE (
    id bigint,
    name text,
    description text,
    edited_at timestamptz,
    use_count bigint,
    resource_count bigint
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT
    template.id,
    template.name,
    template.description,
    template.edited_at,
    (
      SELECT count(*)
      FROM public.actions
      WHERE actions.template_id = template.id
        AND private.can_edit_project(actions.project_id)
    ) AS use_count,
    (
      SELECT count(*)
      FROM public.action_template_resources
      WHERE action_template_resources.template_id = template.id
    ) AS resource_count
  FROM public.action_templates AS template
  WHERE template.owner_id = (SELECT auth.uid())
  ORDER BY template.edited_at DESC, template.id DESC;
$function$;

CREATE FUNCTION public.create_action_template(target_project bigint, target_action bigint)
  RETURNS jsonb
  LANGUAGE sql
  VOLATILE
  SECURITY INVOKER
  SET search_path TO ''
  AS $function$
  SELECT private.create_action_template(target_project, target_action);
$function$;

CREATE FUNCTION public.apply_action_template(
  target_project bigint,
  target_action bigint,
  target_template bigint
)
  RETURNS jsonb
  LANGUAGE sql
  VOLATILE
  SECURITY INVOKER
  SET search_path TO ''
  AS $function$
  SELECT private.apply_action_template(target_project, target_action, target_template);
$function$;

CREATE FUNCTION public.unsync_action(target_project bigint, target_action bigint)
  RETURNS void
  LANGUAGE sql
  VOLATILE
  SECURITY INVOKER
  SET search_path TO ''
  AS $function$
  SELECT private.unsync_action(target_project, target_action);
$function$;

CREATE FUNCTION public.delete_action_template(target_template bigint)
  RETURNS void
  LANGUAGE sql
  VOLATILE
  SECURITY INVOKER
  SET search_path TO ''
  AS $function$
  SELECT private.delete_action_template(target_template);
$function$;

CREATE FUNCTION public.update_action_template(
  target_template bigint,
  template_name text,
  template_description text,
  template_resource_ids bigint[]
)
  RETURNS void
  LANGUAGE sql
  VOLATILE
  SECURITY INVOKER
  SET search_path TO ''
  AS $function$
  SELECT private.update_action_template(
    target_template,
    template_name,
    template_description,
    template_resource_ids
  );
$function$;

REVOKE ALL ON FUNCTION private.create_action_template(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.apply_action_template(bigint, bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.unsync_action(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.delete_action_template(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.update_action_template(bigint, text, text, bigint[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_action_templates() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_action_template(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.apply_action_template(bigint, bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unsync_action(bigint, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_action_template(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_action_template(bigint, text, text, bigint[]) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.create_action_template(bigint, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION private.apply_action_template(bigint, bigint, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION private.unsync_action(bigint, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION private.delete_action_template(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_action_template(bigint, text, text, bigint[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_action_templates() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_action_template(bigint, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_action_template(bigint, bigint, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unsync_action(bigint, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_action_template(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_action_template(bigint, text, text, bigint[]) TO authenticated;
