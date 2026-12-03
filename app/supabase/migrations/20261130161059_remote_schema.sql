SET local check_function_bodies = off;

DROP POLICY "Members can delete action features" ON "public"."action_features";

DROP POLICY "Members can insert action features" ON "public"."action_features";

DROP POLICY "Members can delete actions" ON "public"."actions";

DROP POLICY "Members can insert actions" ON "public"."actions";

DROP POLICY "Members can update actions" ON "public"."actions";

DROP POLICY "Editors can delete map features" ON "public"."map_features";

DROP POLICY "Editors can update map features" ON "public"."map_features";

DROP POLICY "Members can insert map features" ON "public"."map_features";

DROP POLICY "Members can delete their map" ON "public"."maps";

DROP POLICY "Members can insert their map" ON "public"."maps";

DROP POLICY "Members can update their map" ON "public"."maps";

DROP POLICY "Users can update projects they belong to" ON "public"."projects";

DROP POLICY "Users can view projects they belong to" ON "public"."projects";

CREATE TABLE "public"."project_document_sections" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "project_id" bigint                   NOT NULL,
  "title"      text                     NOT NULL DEFAULT 'Untitled section'::text,
  "content"    jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "sort_order" integer                  NOT NULL DEFAULT 0,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "edited_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "project_document_sections_pkey" PRIMARY KEY (id),
  CONSTRAINT "project_document_sections_title_not_blank" CHECK ((char_length(btrim(title)) > 0))
);

ALTER TABLE "public"."project_document_sections"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."project_document_sections" FROM "anon";

CREATE OR REPLACE FUNCTION private.can_edit_project (
  target_project bigint
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT private.caller_project_role(target_project) IN (
    'owner'::public.project_permissions,
    'editor'::public.project_permissions
  );
$function$;

CREATE OR REPLACE FUNCTION private.delete_project (
  target_project bigint
)
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  caller uuid;
  caller_role public.project_permissions;
  successor uuid;
BEGIN
  caller := auth.uid();
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not signed in.' USING ERRCODE = '42501';
  END IF;

  PERFORM projects.id
  FROM public.projects AS projects
  WHERE projects.id = target_project
  FOR UPDATE;

  SELECT members.role
  INTO caller_role
  FROM public.project_members AS members
  WHERE members.project_id = target_project
    AND members.user_id = caller;

  IF caller_role IS NULL THEN
    RAISE EXCEPTION 'You are not a member of this project.' USING ERRCODE = '42501';
  END IF;

  IF caller_role <> 'owner' THEN
    DELETE FROM public.project_members
    WHERE project_id = target_project
      AND user_id = caller;

    RETURN 'left';
  END IF;

  SELECT members.user_id
  INTO successor
  FROM public.project_members AS members
  WHERE members.project_id = target_project
    AND members.role = 'editor'
  ORDER BY members.created_at ASC, members.user_id ASC
  LIMIT 1;

  IF successor IS NOT NULL THEN
    DELETE FROM public.project_members
    WHERE project_id = target_project
      AND user_id = caller;

    UPDATE public.project_members
    SET role = 'owner', updated_at = pg_catalog.now()
    WHERE project_id = target_project
      AND user_id = successor;

    RETURN 'transferred';
  END IF;

  DELETE FROM public.projects
  WHERE id = target_project;

  RETURN 'deleted';
END;
$function$;

CREATE OR REPLACE FUNCTION private.set_action_status (
  target_project bigint,
  target_action  bigint,
  next_status    text
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in.' USING ERRCODE = '42501';
  END IF;

  IF next_status NOT IN ('planned', 'in-progress', 'done', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid status.' USING ERRCODE = '22023';
  END IF;

  IF NOT (SELECT private.is_project_member(target_project)) THEN
    RAISE EXCEPTION 'You are not a member of this project.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.actions
  SET
    status = next_status,
    edited_at = pg_catalog.now()
  WHERE id = target_action
    AND project_id = target_project;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Action not found.' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_action_status (
  target_project bigint,
  target_action  bigint,
  next_status    text
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
  SELECT private.set_action_status(target_project, target_action, next_status);
$function$;

ALTER TABLE "public"."project_document_sections"
  ADD CONSTRAINT "project_document_sections_project_id_fkey" FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;

CREATE INDEX project_document_sections_order_idx ON public.project_document_sections USING btree (project_id, sort_order, created_at);

CREATE POLICY "Editors can delete action features" ON "public"."action_features"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.can_edit_project(action_features.project_id) AS can_edit_project));

CREATE POLICY "Editors can insert action features" ON "public"."action_features"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.can_edit_project(action_features.project_id) AS can_edit_project));

CREATE POLICY "Editors can delete actions" ON "public"."actions"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.can_edit_project(actions.project_id) AS can_edit_project));

CREATE POLICY "Editors can insert actions" ON "public"."actions"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.can_edit_project(actions.project_id) AS can_edit_project));

CREATE POLICY "Editors can update actions" ON "public"."actions"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.can_edit_project(actions.project_id) AS can_edit_project))
  WITH CHECK (( SELECT private.can_edit_project(actions.project_id) AS can_edit_project));

CREATE POLICY "Editors can delete map features" ON "public"."map_features"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.can_edit_project(map_features.map_id) AS can_edit_project));

CREATE POLICY "Editors can insert map features" ON "public"."map_features"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.can_edit_project(map_features.map_id) AS can_edit_project));

CREATE POLICY "Editors can update map features" ON "public"."map_features"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.can_edit_project(map_features.map_id) AS can_edit_project))
  WITH CHECK (( SELECT private.can_edit_project(map_features.map_id) AS can_edit_project));

CREATE POLICY "Editors can delete their map" ON "public"."maps"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.can_edit_project(maps.project_id) AS can_edit_project));

CREATE POLICY "Editors can insert their map" ON "public"."maps"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.can_edit_project(maps.project_id) AS can_edit_project));

CREATE POLICY "Editors can update their map" ON "public"."maps"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.can_edit_project(maps.project_id) AS can_edit_project))
  WITH CHECK (( SELECT private.can_edit_project(maps.project_id) AS can_edit_project));

CREATE POLICY "Editors can delete project document sections" ON "public"."project_document_sections"
  FOR DELETE
  TO "authenticated"
  USING
    ((( SELECT private.is_project_member(project_document_sections.project_id) AS is_project_member) AND (( SELECT
    private.role_rank(private.caller_project_role(project_document_sections.project_id)) AS role_rank) >= 2)));

CREATE POLICY "Editors can insert project document sections" ON "public"."project_document_sections"
  FOR INSERT
  TO "authenticated"
  WITH
    CHECK
    ((( SELECT private.is_project_member(project_document_sections.project_id) AS is_project_member) AND (( SELECT
    private.role_rank(private.caller_project_role(project_document_sections.project_id)) AS role_rank) >= 2)));

CREATE POLICY "Editors can update project document sections" ON "public"."project_document_sections"
  FOR UPDATE
  TO "authenticated"
  USING
    ((( SELECT private.is_project_member(project_document_sections.project_id) AS is_project_member) AND (( SELECT
    private.role_rank(private.caller_project_role(project_document_sections.project_id)) AS role_rank) >= 2)))
  WITH
    CHECK
    ((( SELECT private.is_project_member(project_document_sections.project_id) AS is_project_member) AND (( SELECT
    private.role_rank(private.caller_project_role(project_document_sections.project_id)) AS role_rank) >= 2)));

CREATE POLICY "Members can view project document sections" ON "public"."project_document_sections"
  FOR SELECT
  TO "authenticated"
  USING (( SELECT private.is_project_member(project_document_sections.project_id) AS is_project_member));

CREATE POLICY "Editors can update projects" ON "public"."projects"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.can_edit_project(projects.id) AS can_edit_project))
  WITH CHECK (( SELECT private.can_edit_project(projects.id) AS can_edit_project));

CREATE POLICY "Users can view projects they belong to" ON "public"."projects"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT private.is_project_member(projects.id) AS is_project_member) OR (created_by = ( SELECT auth.uid() AS uid))));

REVOKE ALL ON FUNCTION "private"."can_edit_project"(bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."can_edit_project"(bigint) TO "authenticated";

REVOKE ALL ON FUNCTION "private"."set_action_status"(bigint, bigint, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."set_action_status"(bigint, bigint, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."set_action_status"(bigint, bigint, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "public"."set_action_status"(bigint, bigint, text) TO "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."set_action_status"(bigint, bigint, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_action_status"(bigint, bigint, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_action_status"(bigint, bigint, text) TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."project_document_sections" TO "authenticated";

REVOKE ALL ON TABLE "public"."project_document_sections" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."project_document_sections" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."project_document_sections" TO "service_role";

