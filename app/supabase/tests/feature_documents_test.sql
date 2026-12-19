BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT plan(12);

WITH projects AS (
  INSERT INTO public.projects ("Title", created_by)
  VALUES ('Feature document RLS test', '11111111-1111-4111-8111-111111111111')
  RETURNING id
)
SELECT set_config('test.feature_project', id::text, true) FROM projects;

WITH projects AS (
  INSERT INTO public.projects ("Title", created_by)
  VALUES ('Other feature document RLS test', '11111111-1111-4111-8111-111111111111')
  RETURNING id
)
SELECT set_config('test.other_feature_project', id::text, true) FROM projects;

INSERT INTO public.project_members (project_id, user_id, role)
VALUES
  (current_setting('test.feature_project')::bigint, '11111111-1111-4111-8111-111111111111', 'owner'),
  (current_setting('test.feature_project')::bigint, '22222222-2222-4222-8222-222222222222', 'editor'),
  (current_setting('test.feature_project')::bigint, '33333333-3333-4333-8333-333333333333', 'viewer'),
  (current_setting('test.other_feature_project')::bigint, '11111111-1111-4111-8111-111111111111', 'owner');

INSERT INTO public.map_features (id, map_id, name, geometry)
SELECT
  id, current_setting('test.feature_project')::bigint, name,
  '{"type":"Polygon","coordinates":[[[-81,41],[-81.01,41],[-81.01,41.01],[-81,41]]]}'::jsonb
FROM (VALUES
  (gen_random_uuid(), 'Plan test feature'),
  (gen_random_uuid(), 'Other plan test feature')
) AS fixtures(id, name);

SELECT set_config('test.feature_id', id::text, true) FROM public.map_features
WHERE map_id = current_setting('test.feature_project')::bigint AND name = 'Plan test feature';

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

SELECT lives_ok($$
  INSERT INTO public.feature_documents (project_id, map_feature_id, content)
  VALUES (current_setting('test.feature_project')::bigint, current_setting('test.feature_id')::uuid, '[{"type":"paragraph","content":"Owner"}]')
$$, 'owner can create a feature document');

SELECT throws_ok($$
  INSERT INTO public.feature_documents (project_id, map_feature_id)
  VALUES (current_setting('test.other_feature_project')::bigint, current_setting('test.feature_id')::uuid)
$$, '23503', NULL, 'a feature document must use the same project as the polygon');

SET LOCAL request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';

SELECT results_eq($$
  UPDATE public.feature_documents
  SET content = '[{"type":"paragraph","content":"Editor"}]'
  WHERE map_feature_id = current_setting('test.feature_id')::uuid
  RETURNING content -> 0 ->> 'content'
$$, $$VALUES ('Editor'::text)$$, 'editor can update a feature document');

SET LOCAL request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';

SELECT results_eq($$
  SELECT content -> 0 ->> 'content' FROM public.feature_documents
  WHERE map_feature_id = current_setting('test.feature_id')::uuid
$$, $$VALUES ('Editor'::text)$$, 'viewer can read the saved document');

SELECT throws_ok($$
  INSERT INTO public.feature_documents (project_id, map_feature_id)
  SELECT map_id, id FROM public.map_features
  WHERE map_id = current_setting('test.feature_project')::bigint AND name = 'Other plan test feature'
$$, '42501', NULL, 'viewer cannot create a feature document');

SELECT is_empty($$
  UPDATE public.feature_documents SET content = '[]'
  WHERE map_feature_id = current_setting('test.feature_id')::uuid RETURNING 1
$$, 'viewer cannot update the document');

SELECT is_empty($$
  DELETE FROM public.feature_documents
  WHERE map_feature_id = current_setting('test.feature_id')::uuid RETURNING 1
$$, 'viewer cannot delete the document');

SELECT is_empty($$
  DELETE FROM public.map_features
  WHERE id = current_setting('test.feature_id')::uuid RETURNING 1
$$, 'viewer cannot delete the document by deleting its polygon');

SELECT is_empty($$
  DELETE FROM public.maps
  WHERE project_id = current_setting('test.feature_project')::bigint RETURNING 1
$$, 'viewer cannot delete documents by deleting the map');

SET LOCAL request.jwt.claim.sub = '55555555-5555-4555-8555-555555555555';

SELECT is_empty($$
  SELECT 1 FROM public.feature_documents WHERE map_feature_id = current_setting('test.feature_id')::uuid
$$, 'authenticated nonmembers cannot read the document');

SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT * FROM public.feature_documents$$, '42501', NULL, 'anonymous users cannot read documents');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
DELETE FROM public.map_features WHERE id = current_setting('test.feature_id')::uuid;

SELECT is_empty($$
  SELECT 1 FROM public.feature_documents WHERE map_feature_id = current_setting('test.feature_id')::uuid
$$, 'deleting a polygon cascades to its document');

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
