-- Bodega física para equipos en cola de borrado (sin certificar aún)

INSERT INTO warehouses (code, name, description, is_active)
VALUES (
  'BOD-PWB',
  'Pendiente de Borrar',
  'Equipos recibidos o derivados a borrado de datos; aún sin certificación wipe. Trasladables a reparación, remarketing, etc.',
  true
)
ON CONFLICT (code) DO UPDATE
SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  is_active = true;

-- OS en data_wipe + activo sin wipe completado → pendiente de borrar
UPDATE public.assets a
SET
  current_warehouse_id = w.id,
  location = 'BOD-PWB',
  updated_at = NOW(),
  last_transfer_date = COALESCE(a.last_transfer_date, NOW())
FROM public.work_orders wo,
     public.warehouses w
WHERE w.code = 'BOD-PWB'
  AND wo.asset_id = a.id
  AND wo.status = 'data_wipe'
  AND a.status IN ('received', 'wiping')
  AND (a.wipe_completed_at IS NULL OR a.wipe_certificate_id IS NULL)
  AND (a.current_warehouse_id IS DISTINCT FROM w.id OR a.location IS DISTINCT FROM 'BOD-PWB');