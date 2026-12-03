-- Map and polygon deletes also delete their stand documents through foreign keys.
-- Keep that path subject to the same editor role as a direct document delete.
CREATE POLICY "Only editors can delete stand polygons"
  ON public.map_features
  AS RESTRICTIVE
  FOR DELETE
  TO authenticated
  USING ((SELECT private.role_rank(private.caller_project_role(map_id))) >= 2);

CREATE POLICY "Only editors can delete stand maps"
  ON public.maps
  AS RESTRICTIVE
  FOR DELETE
  TO authenticated
  USING ((SELECT private.role_rank(private.caller_project_role(project_id))) >= 2);
