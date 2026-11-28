-- Tras recepciones con tipo genérico «Equipo», normalizar a Laptop cuando marca/modelo es portátil.
UPDATE assets
SET asset_type = 'Laptop',
    updated_at = NOW()
WHERE lower(trim(coalesce(asset_type, ''))) IN ('equipo', '')
  AND (
    model ILIKE '%thinkpad%'
    OR model ILIKE '%latitude%'
    OR model ILIKE '%laptitude%'
    OR model ILIKE '%surface laptop%'
    OR model ILIKE '%macbook%'
    OR model ILIKE '%zbook%'
    OR model ILIKE '%zb%pk%'
    OR model ILIKE '%elitebook%'
    OR model ILIKE '%probook%'
    OR model ILIKE '%ideapad%'
    OR model ILIKE '%yoga%'
    OR model ILIKE '%chassis type: laptop%'
    OR model ILIKE '%laptop%'
    OR model ILIKE '%notebook%'
    OR model ILIKE '%inspiron%'
    OR model ILIKE '%xps%'
    OR model ILIKE '%pavilion%'
    OR manufacturer ILIKE '%lenovo%'
  );