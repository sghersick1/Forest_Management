-- New maps open on the contiguous United States.
ALTER TABLE public.maps
  ALTER COLUMN camera_x SET DEFAULT -95.8345,
  ALTER COLUMN camera_y SET DEFAULT 37.9404,
  ALTER COLUMN map_zoom SET DEFAULT 3.4;
