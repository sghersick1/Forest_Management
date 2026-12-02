-- Resources become a personal library that follows the account across projects.
-- A resource has an owner and no project. action_resources still carries
-- project_id, so attaching a resource to an action stays scoped to one project.
-- Existing resources keep their owner and links; only project_id is dropped.

DROP POLICY "Members can view owned or linked resources" ON public.resources;
DROP POLICY "Editors can insert own resources" ON public.resources;
DROP POLICY "Editors can update own resources" ON public.resources;
DROP POLICY "Editors can delete own resources" ON public.resources;
DROP POLICY "Editors can link own resources" ON public.action_resources;
DROP POLICY "Editors can unlink own resources" ON public.action_resources;

DROP FUNCTION private.owns_project_resource(bigint, bigint);
DROP FUNCTION private.resource_is_linked(bigint, bigint);

ALTER TABLE public.action_resources
  DROP CONSTRAINT action_resources_resource_project_fkey;
ALTER TABLE public.resources
  DROP CONSTRAINT resources_id_project_id_key;
ALTER TABLE public.resources
  DROP COLUMN project_id;

ALTER TABLE public.action_resources
  ADD CONSTRAINT action_resources_resource_id_fkey
  FOREIGN KEY (resource_id)
  REFERENCES public.resources (id)
  ON DELETE CASCADE;

-- Definer helpers keep RLS between resources and action_resources non-recursive.
CREATE FUNCTION private.owns_resource(target_resource bigint)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.resources
    WHERE resources.id = target_resource
      AND resources.owner_id = (SELECT auth.uid())
  );
$function$;

-- True when the resource is attached to an action in a project the caller belongs to.
CREATE FUNCTION private.resource_is_linked_in_member_project(target_resource bigint)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.action_resources
    WHERE action_resources.resource_id = target_resource
      AND private.is_project_member(action_resources.project_id)
  );
$function$;

REVOKE ALL ON FUNCTION private.owns_resource(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.resource_is_linked_in_member_project(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.owns_resource(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION private.resource_is_linked_in_member_project(bigint) TO authenticated;

-- Owners see their whole library. Other members see only what is attached in
-- their project.
CREATE POLICY "Owners and linked members can view resources"
  ON public.resources
  FOR SELECT
  TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    OR (SELECT private.resource_is_linked_in_member_project(id))
  );

CREATE POLICY "Users can insert own resources"
  ON public.resources
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can update resources"
  ON public.resources
  FOR UPDATE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can delete resources"
  ON public.resources
  FOR DELETE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

-- Attaching and unlinking still need current edit rights in that project.
CREATE POLICY "Editors can link own resources"
  ON public.action_resources
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.can_edit_project(project_id))
    AND (SELECT private.owns_resource(resource_id))
  );

CREATE POLICY "Editors can unlink own resources"
  ON public.action_resources
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.can_edit_project(project_id))
    AND (SELECT private.owns_resource(resource_id))
  );
