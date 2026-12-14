-- A template snapshots every resource link on the action, including a link
-- another editor added. Syncing writes that snapshot back and drops a link
-- only when the snapshot does not list it, so unsync still has those rows.

CREATE OR REPLACE FUNCTION private.replace_action_template_links(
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
  DELETE FROM public.action_resources AS link
  WHERE link.action_id = target_action
    AND link.project_id = target_project
    AND NOT EXISTS (
      SELECT 1
      FROM public.action_template_resources AS template_resources
      WHERE template_resources.template_id = target_template
        AND template_resources.resource_id = link.resource_id
    );

  INSERT INTO public.action_resources (action_id, project_id, resource_id)
  SELECT target_action, target_project, template_resources.resource_id
  FROM public.action_template_resources AS template_resources
  WHERE template_resources.template_id = target_template
    AND NOT EXISTS (
      SELECT 1
      FROM public.action_resources AS link
      WHERE link.action_id = target_action
        AND link.project_id = target_project
        AND link.resource_id = template_resources.resource_id
    );
END;
$function$;

CREATE OR REPLACE FUNCTION private.create_action_template(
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
  SELECT created.id, action_resources.resource_id
  FROM public.action_resources
  WHERE action_resources.action_id = target_action
    AND action_resources.project_id = target_project;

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

CREATE OR REPLACE FUNCTION private.update_action_template(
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

  DELETE FROM public.action_template_resources AS link
  USING public.resources
  WHERE link.template_id = target_template
    AND resources.id = link.resource_id
    AND resources.owner_id = actor;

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

  PERFORM private.replace_action_template_links(actions.project_id, actions.id, target_template)
  FROM public.actions
  WHERE actions.template_id = target_template;
END;
$function$;
