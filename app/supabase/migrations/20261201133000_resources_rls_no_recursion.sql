-- Break RLS recursion between resources <-> action_resources via definer helpers.

CREATE FUNCTION private.owns_project_resource(target_project bigint, target_resource bigint)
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
      AND resources.project_id = target_project
      AND resources.owner_id = (SELECT auth.uid())
  );
$function$;

CREATE FUNCTION private.resource_is_linked(target_project bigint, target_resource bigint)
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
      AND action_resources.project_id = target_project
  );
$function$;

REVOKE ALL ON FUNCTION private.owns_project_resource(bigint, bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.resource_is_linked(bigint, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.owns_project_resource(bigint, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION private.resource_is_linked(bigint, bigint) TO authenticated;

DROP POLICY "Members can view owned or linked resources" ON public.resources;
CREATE POLICY "Members can view owned or linked resources"
  ON public.resources
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_project_member(project_id))
    AND (
      owner_id = (SELECT auth.uid())
      OR (SELECT private.resource_is_linked(project_id, id))
    )
  );

DROP POLICY "Editors can link own resources" ON public.action_resources;
CREATE POLICY "Editors can link own resources"
  ON public.action_resources
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.can_edit_project(project_id))
    AND (SELECT private.owns_project_resource(project_id, resource_id))
  );

DROP POLICY "Owners can unlink resources" ON public.action_resources;
CREATE POLICY "Owners can unlink resources"
  ON public.action_resources
  FOR DELETE
  TO authenticated
  USING ((SELECT private.owns_project_resource(project_id, resource_id)));
