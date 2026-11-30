DROP POLICY "Members can delete map features" ON "public"."map_features";

DROP POLICY "Members can update map features" ON "public"."map_features";

ALTER TABLE "public"."project_document_sections"
  DROP CONSTRAINT "project_document_sections_project_id_fkey";

DROP TABLE "public"."project_document_sections";

CREATE POLICY "Editors can delete map features" ON "public"."map_features"
  FOR DELETE
  TO "authenticated"
  USING
    ((( SELECT private.is_project_member(map_features.map_id) AS is_project_member) AND (( SELECT private.role_rank(private.caller_project_role(map_features.map_id)) AS role_rank)
    >= 2)));

CREATE POLICY "Editors can update map features" ON "public"."map_features"
  FOR UPDATE
  TO "authenticated"
  USING
    ((( SELECT private.is_project_member(map_features.map_id) AS is_project_member) AND (( SELECT private.role_rank(private.caller_project_role(map_features.map_id)) AS role_rank)
    >= 2)))
  WITH
    CHECK
    ((( SELECT private.is_project_member(map_features.map_id) AS is_project_member) AND (( SELECT private.role_rank(private.caller_project_role(map_features.map_id)) AS role_rank)
    >= 2)));

