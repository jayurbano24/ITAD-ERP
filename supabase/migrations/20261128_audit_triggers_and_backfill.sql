-- Triggers de auditoría + backfill desde inventory_movements y work_orders

CREATE OR REPLACE FUNCTION public.trigger_audit_asset_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_action TEXT;
    v_module TEXT := 'LOGISTICS';
    v_changes JSONB := '{}'::JSONB;
    v_description TEXT;
    v_user_name TEXT;
    v_user_email TEXT;
    v_user_role TEXT;
    v_user_id UUID;
    v_old_warehouse_name TEXT;
    v_new_warehouse_name TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NOT NULL THEN
        SELECT p.full_name, p.email, p.role
        INTO v_user_name, v_user_email, v_user_role
        FROM profiles p
        WHERE p.id = v_user_id;
    END IF;

    v_user_name := COALESCE(v_user_name, current_setting('app.current_user', true), 'Sistema');
    v_user_email := COALESCE(v_user_email, current_setting('app.current_email', true), 'sistema@itad.gt');
    v_user_role := COALESCE(v_user_role, current_setting('app.current_role', true), 'system');

    IF TG_OP = 'INSERT' THEN
        v_action := 'CREATE';
        v_description := format('Serie %s: ingresada al sistema', NEW.serial_number);
        v_changes := jsonb_build_object('status', jsonb_build_object('old', null, 'new', NEW.status));
    ELSIF TG_OP = 'UPDATE' THEN
        v_action := 'UPDATE';
        IF OLD.status IS DISTINCT FROM NEW.status THEN
            v_description := format('Serie %s: estado %s → %s', NEW.serial_number, OLD.status, NEW.status);
            v_changes := jsonb_build_object(
                'status', jsonb_build_object('old', OLD.status, 'new', NEW.status)
            );
        ELSIF OLD.current_warehouse_id IS DISTINCT FROM NEW.current_warehouse_id THEN
            v_module := 'WAREHOUSE';
            v_action := 'TRANSFER';
            IF OLD.current_warehouse_id IS NOT NULL THEN
                SELECT name INTO v_old_warehouse_name FROM warehouses WHERE id = OLD.current_warehouse_id;
            END IF;
            IF NEW.current_warehouse_id IS NOT NULL THEN
                SELECT name INTO v_new_warehouse_name FROM warehouses WHERE id = NEW.current_warehouse_id;
            END IF;
            v_description := format(
                'Serie %s: bodega %s → %s',
                NEW.serial_number,
                COALESCE(v_old_warehouse_name, 'Sin bodega'),
                COALESCE(v_new_warehouse_name, 'Sin bodega')
            );
            v_changes := jsonb_build_object(
                'current_warehouse_id',
                jsonb_build_object(
                    'old', COALESCE(v_old_warehouse_name, OLD.current_warehouse_id::text),
                    'new', COALESCE(v_new_warehouse_name, NEW.current_warehouse_id::text)
                )
            );
        ELSE
            v_description := format('Serie %s: datos actualizados', NEW.serial_number);
            IF to_jsonb(OLD) IS DISTINCT FROM to_jsonb(NEW) THEN
                v_changes := jsonb_strip_nulls(to_jsonb(NEW) - to_jsonb(OLD));
            END IF;
        END IF;
    ELSIF TG_OP = 'DELETE' THEN
        v_action := 'DELETE';
        v_description := format('Serie %s: eliminada', OLD.serial_number);
        v_changes := to_jsonb(OLD);
    END IF;

    INSERT INTO audit_logs (
        action, module, entity_type, entity_id, entity_reference,
        description, user_id, user_name, user_email, user_role,
        asset_id, data_before, data_after, changes_summary, created_at
    ) VALUES (
        v_action, v_module, 'ASSET',
        COALESCE(NEW.id, OLD.id),
        COALESCE(NEW.serial_number, OLD.serial_number, COALESCE(NEW.id, OLD.id)::text),
        v_description, v_user_id, v_user_name, v_user_email, v_user_role,
        COALESCE(NEW.id, OLD.id),
        CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
        CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END,
        NULLIF(v_changes, '{}'::jsonb),
        NOW()
    );

    RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trigger_audit_asset_changes ON public.assets;
CREATE TRIGGER trigger_audit_asset_changes
    AFTER INSERT OR UPDATE OR DELETE ON public.assets
    FOR EACH ROW
    EXECUTE FUNCTION public.trigger_audit_asset_changes();

CREATE OR REPLACE FUNCTION public.trigger_audit_work_order_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_changes JSONB := '{}'::JSONB;
    v_description TEXT;
    v_user_name TEXT;
    v_user_email TEXT;
    v_user_role TEXT;
    v_user_id UUID;
    v_action TEXT := 'UPDATE';
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NOT NULL THEN
        SELECT p.full_name, p.email, p.role
        INTO v_user_name, v_user_email, v_user_role
        FROM profiles p
        WHERE p.id = v_user_id;
    END IF;

    v_user_name := COALESCE(v_user_name, 'Sistema');
    v_user_email := COALESCE(v_user_email, 'sistema@itad.gt');
    v_user_role := COALESCE(v_user_role, 'system');

    IF OLD.status IS DISTINCT FROM NEW.status THEN
        v_action := 'STATUS_CHANGE';
        v_changes := jsonb_build_object(
            'status', jsonb_build_object('old', OLD.status, 'new', NEW.status)
        );
        v_description := format(
            'OT %s: estado %s → %s',
            COALESCE(NEW.work_order_number, NEW.id::text),
            OLD.status,
            NEW.status
        );
    ELSE
        v_description := format('OT %s: actualizada', COALESCE(NEW.work_order_number, NEW.id::text));
        IF to_jsonb(OLD) IS DISTINCT FROM to_jsonb(NEW) THEN
            v_changes := jsonb_strip_nulls(to_jsonb(NEW) - to_jsonb(OLD));
        END IF;
    END IF;

    INSERT INTO audit_logs (
        action, module, entity_type, entity_id, entity_reference,
        description, user_id, user_name, user_email, user_role,
        ticket_id, work_order_id, asset_id,
        data_before, data_after, changes_summary, created_at
    ) VALUES (
        v_action, 'WORKSHOP', 'WORK_ORDER', NEW.id,
        COALESCE(NEW.work_order_number, NEW.id::text),
        v_description, v_user_id, v_user_name, v_user_email, v_user_role,
        NEW.ticket_id, NEW.id, NEW.asset_id,
        to_jsonb(OLD), to_jsonb(NEW), NULLIF(v_changes, '{}'::jsonb),
        NOW()
    );

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_audit_work_order_update ON public.work_orders;
CREATE TRIGGER trigger_audit_work_order_update
    AFTER UPDATE ON public.work_orders
    FOR EACH ROW
    EXECUTE FUNCTION public.trigger_audit_work_order_update();

-- Backfill movimientos de bodega
INSERT INTO audit_logs (
    action, module, description, entity_type, entity_id, entity_reference,
    asset_id, user_id, user_name, user_email, user_role, changes_summary, created_at
)
SELECT
    'TRANSFER',
    'WAREHOUSE',
    format(
        'Serie %s: traslado %s → %s',
        a.serial_number,
        COALESCE(fw.name, 'Origen'),
        COALESCE(tw.name, 'Destino')
    ),
    'ASSET',
    im.asset_id,
    a.serial_number,
    im.asset_id,
    im.created_by,
    COALESCE(p.full_name, 'Sistema'),
    COALESCE(p.email, 'sistema@itad.gt'),
    COALESCE(p.role::text, 'system'),
    jsonb_build_object(
        'movement_type', im.movement_type,
        'from_warehouse', COALESCE(fw.name, im.from_warehouse_id::text),
        'to_warehouse', COALESCE(tw.name, im.to_warehouse_id::text)
    ),
    COALESCE(im.created_at, im.transfer_date, NOW())
FROM inventory_movements im
JOIN assets a ON a.id = im.asset_id
LEFT JOIN warehouses fw ON fw.id = im.from_warehouse_id
LEFT JOIN warehouses tw ON tw.id = im.to_warehouse_id
LEFT JOIN profiles p ON p.id = im.created_by
WHERE NOT EXISTS (
    SELECT 1 FROM audit_logs al
    WHERE al.entity_type = 'ASSET'
      AND al.asset_id = im.asset_id
      AND al.created_at = COALESCE(im.created_at, im.transfer_date, NOW())
      AND al.action = 'TRANSFER'
);

-- Snapshot inicial de OTs existentes (solo referencia histórica)
INSERT INTO audit_logs (
    action, module, description, entity_type, entity_id, entity_reference,
    work_order_id, asset_id, user_name, changes_summary, created_at
)
SELECT
    'CREATE',
    'WORKSHOP',
    format('OT %s registrada (histórico)', COALESCE(wo.work_order_number, wo.id::text)),
    'WORK_ORDER',
    wo.id,
    COALESCE(wo.work_order_number, wo.id::text),
    wo.id,
    wo.asset_id,
    'Sistema',
    jsonb_build_object('status', jsonb_build_object('old', null, 'new', wo.status)),
    COALESCE(wo.updated_at, wo.created_at, NOW())
FROM work_orders wo
WHERE NOT EXISTS (
    SELECT 1 FROM audit_logs al WHERE al.work_order_id = wo.id
);