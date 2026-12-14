BEGIN;
SELECT plan(22);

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

SELECT set_config(
  'test.resource_id',
  (SELECT id::text FROM public.resources WHERE owner_id = 'b2222222-2222-4222-8222-222222222222'),
  true
);

DELETE FROM public.resources
WHERE owner_id = 'b2222222-2222-4222-8222-222222222222';

SELECT is(
  (SELECT owner_id FROM public.resources WHERE id = current_setting('test.resource_id')::bigint),
  NULL,
  'deleting a used resource leaves the library but keeps the row'
);

SELECT is(
  (SELECT count(*)::int FROM public.action_resources WHERE resource_id = current_setting('test.resource_id')::bigint),
  1,
  'deleting a used resource keeps its action link'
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
  (SELECT count(*)::int FROM public.resources WHERE id = current_setting('test.resource_id')::bigint),
  0,
  'a resource owned by someone else stays hidden once it is unlinked'
);

RESET ROLE;

INSERT INTO public.resources (owner_id, kind, title, url)
VALUES ('b2222222-2222-4222-8222-222222222222', 'link', 'Unused', 'https://example.com/unused');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'b2222222-2222-4222-8222-222222222222';

DELETE FROM public.resources
WHERE owner_id = 'b2222222-2222-4222-8222-222222222222';

SELECT is(
  (SELECT count(*)::int FROM public.resources WHERE title = 'Unused'),
  0,
  'an owner can delete a resource that is attached nowhere'
);

-- A synced action keeps its link when the owner deletes the resource.
RESET ROLE;

SELECT set_config('app.template_write', 'on', true);

INSERT INTO public.action_templates (owner_id, name)
VALUES ('b3333333-3333-4333-8333-333333333333', 'Used template');
INSERT INTO public.action_templates (owner_id, name)
VALUES ('b3333333-3333-4333-8333-333333333333', 'Unused template');
INSERT INTO public.resources (owner_id, kind, title, url)
VALUES
  ('b3333333-3333-4333-8333-333333333333', 'link', 'Synced', 'https://example.com/synced'),
  ('b3333333-3333-4333-8333-333333333333', 'link', 'Account used', 'https://example.com/account-used'),
  ('b3333333-3333-4333-8333-333333333333', 'link', 'Account unused', 'https://example.com/account-unused');

INSERT INTO public.action_template_resources (template_id, resource_id)
SELECT templates.id, resources.id
FROM public.action_templates AS templates, public.resources AS resources
WHERE templates.name = 'Used template' AND resources.title = 'Synced';

INSERT INTO public.action_resources (action_id, project_id, resource_id)
SELECT current_setting('test.action_id')::bigint, current_setting('test.project_id')::bigint, id
FROM public.resources
WHERE title IN ('Synced', 'Account used');

UPDATE public.actions
SET template_id = (SELECT id FROM public.action_templates WHERE name = 'Used template')
WHERE id = current_setting('test.action_id')::bigint;

SELECT set_config('app.template_write', 'off', true);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'b3333333-3333-4333-8333-333333333333';

DELETE FROM public.resources WHERE title = 'Synced';

SELECT is(
  (SELECT owner_id FROM public.resources WHERE title = 'Synced'),
  NULL,
  'deleting a resource on a synced action keeps the row without an owner'
);

SELECT is(
  (
    SELECT count(*)::int
    FROM public.action_resources
    JOIN public.resources ON resources.id = action_resources.resource_id
    WHERE resources.title = 'Synced'
  ),
  1,
  'deleting a resource keeps the synced action link'
);

SELECT is(
  (
    SELECT count(*)::int
    FROM public.action_template_resources
    JOIN public.resources ON resources.id = action_template_resources.resource_id
    WHERE resources.title = 'Synced'
  ),
  1,
  'deleting a resource keeps the template link'
);

-- Deleting the account keeps what is still used and removes the rest.
RESET ROLE;

DELETE FROM auth.users WHERE id = 'b3333333-3333-4333-8333-333333333333';

SELECT is(
  (SELECT owner_id FROM public.resources WHERE title = 'Account used'),
  NULL,
  'deleting an account keeps a used resource without an owner'
);

SELECT is(
  (SELECT count(*)::int FROM public.resources WHERE title = 'Account unused'),
  0,
  'deleting an account removes an unused resource'
);

SELECT is(
  (SELECT count(*)::int FROM public.action_templates WHERE name = 'Unused template'),
  0,
  'deleting an account removes an unused template'
);

SELECT is(
  (SELECT owner_id FROM public.action_templates WHERE name = 'Used template'),
  NULL,
  'deleting an account keeps a used template without an owner'
);

SELECT is(
  (
    SELECT count(*)::int
    FROM public.actions
    WHERE id = current_setting('test.action_id')::bigint
      AND template_id IS NOT NULL
  ),
  1,
  'deleting an account keeps the action synced'
);

SELECT * FROM finish();
ROLLBACK;
