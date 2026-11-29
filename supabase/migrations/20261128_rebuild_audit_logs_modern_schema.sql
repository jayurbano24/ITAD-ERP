-- Reemplaza el esquema legacy de audit_logs (record_id / changed_at) por el modelo usado por la app.
-- Seguro cuando la tabla está vacía o en entornos sin datos legacy que conservar.

DROP TABLE IF EXISTS audit_logs CASCADE;

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action TEXT NOT NULL,
    module TEXT NOT NULL,
    description TEXT,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    user_name TEXT,
    user_email TEXT,
    user_role TEXT,
    entity_type TEXT,
    entity_id UUID,
    entity_reference TEXT,
    ticket_id UUID REFERENCES operations_tickets(id) ON DELETE SET NULL,
    batch_id UUID REFERENCES batches(id) ON DELETE SET NULL,
    asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
    work_order_id UUID REFERENCES work_orders(id) ON DELETE SET NULL,
    data_before JSONB,
    data_after JSONB,
    changes_summary JSONB,
    ip_address TEXT,
    user_agent TEXT,
    session_id TEXT,
    http_method TEXT,
    endpoint TEXT,
    additional_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_module ON audit_logs(module);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_entity_type ON audit_logs(entity_type);
CREATE INDEX idx_audit_logs_entity_id ON audit_logs(entity_id);
CREATE INDEX idx_audit_logs_entity_reference ON audit_logs(entity_reference);
CREATE INDEX idx_audit_logs_ticket_id ON audit_logs(ticket_id);
CREATE INDEX idx_audit_logs_batch_id ON audit_logs(batch_id);
CREATE INDEX idx_audit_logs_asset_id ON audit_logs(asset_id);
CREATE INDEX idx_audit_logs_work_order_id ON audit_logs(work_order_id);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_logs_all ON audit_logs;
CREATE POLICY audit_logs_all ON audit_logs
    FOR ALL
    TO authenticated, anon, service_role
    USING (true)
    WITH CHECK (true);

CREATE OR REPLACE VIEW v_auditoria_detallada AS
SELECT
    al.*,
    p.full_name AS profile_name,
    p.email AS profile_email,
    p.role AS profile_role
FROM audit_logs al
LEFT JOIN profiles p ON al.user_id = p.id;

COMMENT ON TABLE audit_logs IS 'Bitácora de auditoría (modelo ITAD-ERP: módulo, entidad, trazabilidad ticket/lote/serie)';