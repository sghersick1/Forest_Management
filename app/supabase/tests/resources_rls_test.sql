BEGIN;
SELECT plan(13);

INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
SELECT
  '00000000-0000-0000-0000-000000000000',
  account.id::uuid,
  'authenticated',
  'authenticated',
  account.email,
  extensions.crypt(account.email, extensions.gen_salt('bf')),
  now(),
  '',
  '',
  '',
  '',
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  now(),
  now()
FROM (
  VALUES
    ('b1111111-1111-4111-8111-111111111111', 'res-owner@forest.test'),
    ('b2222222-2222-4222-8222-222222222222', 'res-editor@forest.test'),
    ('b3333333-3333-4333-8333-333333333333', 'res-viewer@forest.test')
) AS account (id, email);

INSERT INTO public.projects ("Title", created_by)
VALUES ('Resource Plot', 'b1111111-1111-4111-8111-111111111111');

SELECT set_config(
  'test.project_id',
  (SELECT id::text FROM public.projects WHERE "Title" = 'Resource Plot'),
  true
);

INSERT INTO public.project_members (project_id, user_id, role)
VALUES
  (current_setting('test.project_id')::bigint, 'b1111111-1111-4111-8111-111111111111', 'owner'),
  (current_setting('test.project_id')::bigint, 'b2222222-2222-4222-8222-222222222222', 'editor'),
  (current_setting('test.project_id')::bigint, 'b3333333-3333-4333-8333-333333333333', 'viewer');

INSERT INTO public.actions (project_id, name, status, description)
VALUES (current_setting('test.project_id')::bigint, 'Thin', 'planned', '');

SELECT set_config(
  'test.action_id',
  (SELECT id::text FROM public.actions WHERE project_id = current_setting('test.project_id')::bigint),
  true
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'b3333333-3333-4333-8333-333333333333';

SELECT throws_ok(
  $$
    SELECT public.create_and_link_resource(
      current_setting('test.project_id')::bigint,
      current_setting('test.action_id')::bigint,
      'Viewer guide',
      'https://example.com/viewer',
      ''
    )
  $$,
  '42501',
  NULL,
  'a viewer cannot create and attach a resource'
);

SELECT is(
  (SELECT count(*)::int FROM public.resources WHERE owner_id = 'b3333333-3333-4333-8333-333333333333'),
  0,
  'a refused attach leaves no resource behind'
);

SET LOCAL request.jwt.claim.sub = 'b2222222-2222-4222-8222-222222222222';

SELECT throws_ok(
  $$
    SELECT public.create_and_link_resource(
      current_setting('test.project_id')::bigint,
      current_setting('test.action_id')::bigint,
      'Bad link',
      'javascript:alert(1)',
      ''
    )
  $$,
  '23514',
  NULL,
  'a resource url must be http or https'
);

SELECT lives_ok(
  $$
    SELECT public.create_and_link_resource(
      current_setting('test.project_id')::bigint,
      current_setting('test.action_id')::bigint,
      'Editor guide',
      'https://example.com/editor',
      ''
    )
  $$,
  'an editor can create and attach a resource'
);

SELECT is(
  (
    SELECT count(*)::int
    FROM public.action_resources
    WHERE action_id = current_setting('test.action_id')::bigint
  ),
  1,
  'the new resource is attached to the action'
);

UPDATE public.resources
SET title = 'Editor guide v2'
WHERE owner_id = 'b2222222-2222-4222-8222-222222222222';

SELECT is(
  (SELECT title FROM public.resources WHERE owner_id = 'b2222222-2222-4222-8222-222222222222'),
  'Editor guide v2',
  'an owner who still edits the project can update the resource'
);

SET LOCAL request.jwt.claim.sub = 'b3333333-3333-4333-8333-333333333333';

DELETE FROM public.action_resources
WHERE action_id = current_setting('test.action_id')::bigint;

SELECT is(
  (SELECT count(*)::int FROM public.action_resources WHERE action_id = current_setting('test.action_id')::bigint),
  1,
  'a viewer cannot unlink a resource'
);

RESET ROLE;

UPDATE public.project_members
SET role = 'viewer'
WHERE project_id = current_setting('test.project_id')::bigint
  AND user_id = 'b2222222-2222-4222-8222-222222222222';

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'b2222222-2222-4222-8222-222222222222';

UPDATE public.resources
SET url = 'https://example.com/phish'
WHERE owner_id = 'b2222222-2222-4222-8222-222222222222';

SELECT is(
  (SELECT url FROM public.resources WHERE owner_id = 'b2222222-2222-4222-8222-222222222222'),
  'https://example.com/editor',
  'a demoted owner cannot change a resource attached in the project'
);

DELETE FROM public.resources
WHERE owner_id = 'b2222222-2222-4222-8222-222222222222';

SELECT is(
  (SELECT count(*)::int FROM public.resources WHERE owner_id = 'b2222222-2222-4222-8222-222222222222'),
  1,
  'a demoted owner cannot delete a resource attached in the project'
);

DELETE FROM public.action_resources
WHERE action_id = current_setting('test.action_id')::bigint;

SELECT is(
  (SELECT count(*)::int FROM public.action_resources WHERE action_id = current_setting('test.action_id')::bigint),
  1,
  'a demoted owner cannot unlink the resource'
);

SET LOCAL request.jwt.claim.sub = 'b1111111-1111-4111-8111-111111111111';

DELETE FROM public.action_resources
WHERE action_id = current_setting('test.action_id')::bigint;

SELECT is(
  (SELECT count(*)::int FROM public.action_resources WHERE action_id = current_setting('test.action_id')::bigint),
  0,
  'an editor can unlink a resource owned by someone else'
);

SELECT is(
  (SELECT count(*)::int FROM public.resources WHERE owner_id = 'b2222222-2222-4222-8222-222222222222'),
  0,
  'a resource owned by someone else stays hidden once it is unlinked'
);

SET LOCAL request.jwt.claim.sub = 'b2222222-2222-4222-8222-222222222222';

DELETE FROM public.resources
WHERE owner_id = 'b2222222-2222-4222-8222-222222222222';

SELECT is(
  (SELECT count(*)::int FROM public.resources WHERE owner_id = 'b2222222-2222-4222-8222-222222222222'),
  0,
  'an owner can delete a resource that is attached nowhere'
);

SELECT * FROM finish();
ROLLBACK;
