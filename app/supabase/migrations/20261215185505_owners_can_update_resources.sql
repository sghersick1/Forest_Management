-- Any owner may rename or edit a resource in their library, even one still
-- used in a project they can no longer edit. Matches Owners can delete.

DROP POLICY "Managers can update resources" ON public.resources;
CREATE POLICY "Owners can update resources"
  ON public.resources
  FOR UPDATE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));
