-- Resource writes need current edit rights, not only past ownership.
-- A removed or demoted member must not edit, delete, move, or unlink resources.

DROP POLICY "Owners can update resources" ON public.resources;
CREATE POLICY "Editors can update own resources"
  ON public.resources
  FOR UPDATE
  TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND (SELECT private.can_edit_project(project_id))
  )
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND (SELECT private.can_edit_project(project_id))
  );

DROP POLICY "Owners can delete resources" ON public.resources;
CREATE POLICY "Editors can delete own resources"
  ON public.resources
  FOR DELETE
  TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    AND (SELECT private.can_edit_project(project_id))
  );

DROP POLICY "Owners can unlink resources" ON public.action_resources;
CREATE POLICY "Editors can unlink own resources"
  ON public.action_resources
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.can_edit_project(project_id))
    AND (SELECT private.owns_project_resource(project_id, resource_id))
  );

-- Resources never change project or owner. Only content columns are updatable.
REVOKE UPDATE ON TABLE public.resources FROM authenticated;
GRANT UPDATE (title, description, url, edited_at)
  ON TABLE public.resources TO authenticated;
