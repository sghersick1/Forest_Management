CREATE TABLE public.resources (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id bigint NOT NULL REFERENCES public.projects (id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  kind text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  edited_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT resources_id_project_id_key UNIQUE (id, project_id),
  CONSTRAINT resources_kind_link CHECK (kind = 'link'),
  CONSTRAINT resources_title_not_blank CHECK (char_length(btrim(title)) > 0),
  CONSTRAINT resources_url_not_blank CHECK (char_length(btrim(url)) > 0)
);
CREATE INDEX resources_project_id_idx ON public.resources (project_id);
CREATE INDEX resources_owner_id_idx ON public.resources (owner_id);

CREATE TABLE public.action_resources (
  action_id bigint NOT NULL,
  project_id bigint NOT NULL,
  resource_id bigint NOT NULL,
  PRIMARY KEY (action_id, resource_id),
  CONSTRAINT action_resources_action_project_fkey
    FOREIGN KEY (action_id, project_id)
    REFERENCES public.actions (id, project_id)
    ON DELETE CASCADE,
  CONSTRAINT action_resources_resource_project_fkey
    FOREIGN KEY (resource_id, project_id)
    REFERENCES public.resources (id, project_id)
    ON DELETE CASCADE
);
CREATE INDEX action_resources_resource_id_idx ON public.action_resources (resource_id);
CREATE INDEX action_resources_project_id_idx ON public.action_resources (project_id);

ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.action_resources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.resources FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.action_resources FROM PUBLIC, anon;
REVOKE ALL ON SEQUENCE public.resources_id_seq FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.resources TO authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.action_resources TO authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.resources_id_seq TO authenticated, service_role;

CREATE POLICY "Members can view owned or linked resources"
  ON public.resources
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_project_member(project_id))
    AND (
      owner_id = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.action_resources
        WHERE action_resources.resource_id = resources.id
          AND action_resources.project_id = resources.project_id
      )
    )
  );

CREATE POLICY "Editors can insert own resources"
  ON public.resources
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.can_edit_project(project_id))
    AND owner_id = (SELECT auth.uid())
  );

CREATE POLICY "Owners can update resources"
  ON public.resources
  FOR UPDATE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can delete resources"
  ON public.resources
  FOR DELETE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()));

CREATE POLICY "Members can view action resources"
  ON public.action_resources
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_project_member(project_id)));

CREATE POLICY "Editors can link own resources"
  ON public.action_resources
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.can_edit_project(project_id))
    AND EXISTS (
      SELECT 1
      FROM public.resources
      WHERE resources.id = action_resources.resource_id
        AND resources.project_id = action_resources.project_id
        AND resources.owner_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Owners can unlink resources"
  ON public.action_resources
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.resources
      WHERE resources.id = action_resources.resource_id
        AND resources.project_id = action_resources.project_id
        AND resources.owner_id = (SELECT auth.uid())
    )
  );
