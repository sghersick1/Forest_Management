-- Restores the former-owner guard that earlier merges dropped from the project
-- view policy and from private.delete_project. Applied migrations stay as they
-- are, so this migration moves the database forward instead.

-- A creator reads a project they no longer belong to only while it has no
-- members. After a handoff the former owner loses access.
DROP POLICY "Users can view projects they belong to" ON public.projects;

CREATE POLICY "Users can view projects they belong to"
  ON public.projects
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_project_member(projects.id))
    OR (
      created_by = (SELECT auth.uid())
      AND (SELECT private.project_has_no_members(projects.id))
    )
  );

-- A handoff gives created_by to the new owner.
CREATE OR REPLACE FUNCTION private.delete_project(target_project bigint)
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

    UPDATE public.projects
    SET created_by = successor
    WHERE id = target_project;

    RETURN 'transferred';
  END IF;

  DELETE FROM public.projects
  WHERE id = target_project;

  RETURN 'deleted';
END;
$function$;
