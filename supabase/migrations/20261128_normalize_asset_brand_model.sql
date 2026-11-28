-- Normaliza typos comunes (Laptitude → Latitude, Dell casing)

UPDATE public.assets
SET
  manufacturer = 'Dell',
  model = 'Latitude 5420',
  updated_at = NOW()
WHERE model ILIKE '%laptitude%5420%'
   OR model ILIKE 'laptitude%5420%'
   OR (model ILIKE '%latitude%5420%' AND trim(model) <> 'Latitude 5420');

UPDATE public.assets
SET
  model = trim(regexp_replace(model, '\mLaptitude\M', 'Latitude', 'gi')),
  updated_at = NOW()
WHERE model ~* '\mlaptitude\M';

UPDATE public.assets
SET manufacturer = 'Dell', updated_at = NOW()
WHERE manufacturer ILIKE 'dell%'
  AND manufacturer IS DISTINCT FROM 'Dell';

UPDATE public.ticket_items
SET
  brand = 'Dell',
  model = 'Latitude 5420',
  updated_at = NOW()
WHERE model ILIKE '%laptitude%5420%'
   OR model ILIKE 'laptitude%5420%';

UPDATE public.ticket_items
SET model = trim(regexp_replace(model, '\mLaptitude\M', 'Latitude', 'gi'))
WHERE model ~* '\mlaptitude\M';

UPDATE public.catalog_models
SET name = 'Latitude 5420'
WHERE name ILIKE '%laptitude%5420%'
   OR name ILIKE 'laptitude%5420%';

UPDATE public.catalog_models
SET name = trim(regexp_replace(name, '\mLaptitude\M', 'Latitude', 'gi'))
WHERE name ~* '\mlaptitude\M';