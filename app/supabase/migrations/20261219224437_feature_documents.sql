ALTER TABLE public.stand_documents RENAME TO feature_documents;

ALTER TABLE public.feature_documents
  RENAME CONSTRAINT stand_documents_pkey TO feature_documents_pkey;
ALTER TABLE public.feature_documents
  RENAME CONSTRAINT stand_documents_feature_project_fkey TO feature_documents_feature_project_fkey;

ALTER INDEX public.stand_documents_map_feature_id_idx
  RENAME TO feature_documents_map_feature_id_idx;

ALTER POLICY "Members can view stand documents"
  ON public.feature_documents
  RENAME TO "Members can view feature documents";
ALTER POLICY "Editors can insert stand documents"
  ON public.feature_documents
  RENAME TO "Editors can insert feature documents";
ALTER POLICY "Editors can update stand documents"
  ON public.feature_documents
  RENAME TO "Editors can update feature documents";
ALTER POLICY "Editors can delete stand documents"
  ON public.feature_documents
  RENAME TO "Editors can delete feature documents";

ALTER POLICY "Only editors can delete stand polygons"
  ON public.map_features
  RENAME TO "Only editors can delete feature polygons";
ALTER POLICY "Only editors can delete stand maps"
  ON public.maps
  RENAME TO "Only editors can delete feature maps";

UPDATE public.feature_documents
SET content = (
  SELECT COALESCE(jsonb_agg(
    CASE
      WHEN elem->>'id' = 'stand-description' THEN jsonb_set(elem, '{id}', '"feature-description"'::jsonb)
      WHEN elem->>'id' = 'stand-description-heading' THEN jsonb_set(elem, '{id}', '"feature-description-heading"'::jsonb)
      ELSE elem
    END
    ORDER BY ordinality
  ), '[]'::jsonb)
  FROM jsonb_array_elements(content) WITH ORDINALITY AS blocks(elem, ordinality)
)
WHERE jsonb_typeof(content) = 'array'
  AND content::text LIKE '%stand-description%';
