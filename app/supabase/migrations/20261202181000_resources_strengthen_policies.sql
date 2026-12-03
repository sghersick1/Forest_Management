-- Tightens who may change a shared resource and how one is created.
--
-- 1. A resource stays editable and deletable by its owner only while the owner
--    can still edit every project the resource is attached to. A removed or
--    demoted owner can no longer change a link that other members see.
-- 2. Any editor may unlink a resource from an action in their own project, so
--    a resource left behind by a former member is never stuck on an action.
-- 3. Creating a resource and attaching it to an action is one transaction.

-- True when the caller owns the resource and may edit every project it is
-- attached to. A definer helper keeps RLS between resources and
-- action_resources non-recursive.
CREATE FUNCTION private.can_manage_resource(target_resource bigint)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.resources
      WHERE resources.id = target_resource
        AND resources.owner_id = (SELECT auth.uid())
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.action_resources
      WHERE action_resources.resource_id = target_resource
        AND NOT private.can_edit_project(action_resources.project_id)
    );
$function$;

REVOKE ALL ON FUNCTION private.can_manage_resource(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_manage_resource(bigint) TO authenticated;

DROP POLICY "Owners can update resources" ON public.resources;
CREATE POLICY "Managers can update resources"
  ON public.resources
  FOR UPDATE
  TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND (SELECT private.can_manage_resource(id))
  )
  WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY "Owners can delete resources" ON public.resources;
CREATE POLICY "Managers can delete resources"
  ON public.resources
  FOR DELETE
  TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND (SELECT private.can_manage_resource(id))
  );

DROP POLICY "Editors can unlink own resources" ON public.action_resources;
CREATE POLICY "Editors can unlink resources"
  ON public.action_resources
  FOR DELETE
  TO authenticated
  USING ((SELECT private.can_edit_project(project_id)));

-- Creates a link resource and attaches it to one action. Runs as the caller, so
-- the same RLS applies. If the attach is refused, the new resource is rolled
-- back with it.
CREATE FUNCTION public.create_and_link_resource(
  target_project bigint,
  target_action bigint,
  resource_title text,
  resource_url text,
  resource_description text DEFAULT ''
)
  RETURNS public.resources
  LANGUAGE plpgsql
  VOLATILE
  SECURITY INVOKER
  SET search_path TO ''
  AS $function$
DECLARE
  created public.resources;
BEGIN
  INSERT INTO public.resources (kind, title, url, description)
  VALUES ('link', resource_title, resource_url, COALESCE(resource_description, ''))
  RETURNING * INTO created;

  INSERT INTO public.action_resources (action_id, project_id, resource_id)
  VALUES (target_action, target_project, created.id);

  RETURN created;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_and_link_resource(bigint, bigint, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_and_link_resource(bigint, bigint, text, text, text) TO authenticated;
