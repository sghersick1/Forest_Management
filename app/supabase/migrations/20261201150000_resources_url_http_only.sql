-- Owners can UPDATE resources.url through PostgREST, so enforce http(s) in the
-- database too. NOT VALID checks new and updated rows without failing on any
-- existing bad rows; the UI also refuses to render non-http(s) hrefs.
ALTER TABLE public.resources
  ADD CONSTRAINT resources_url_http CHECK (url ~* '^https?://\S+$') NOT VALID;
