-- Corrige trigger_audit_asset_changes: jsonb - jsonb no existe en PostgreSQL.
-- Sin esto fallan updates de sales_price, cost_amount, serial_number, etc.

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
        ELSIF OLD.sales_price IS DISTINCT FROM NEW.sales_price THEN
            v_module := 'WAREHOUSE';
            v_description := format(
                'Serie %s: precio venta %s → %s',
                NEW.serial_number,
                COALESCE(OLD.sales_price::text, '—'),
                COALESCE(NEW.sales_price::text, '—')
            );
            v_changes := jsonb_build_object(
                'sales_price',
                jsonb_build_object('old', OLD.sales_price, 'new', NEW.sales_price)
            );
        ELSIF OLD.cost_amount IS DISTINCT FROM NEW.cost_amount THEN
            v_module := 'WAREHOUSE';
            v_description := format(
                'Serie %s: costo %s → %s',
                NEW.serial_number,
                COALESCE(OLD.cost_amount::text, '—'),
                COALESCE(NEW.cost_amount::text, '—')
            );
            v_changes := jsonb_build_object(
                'cost_amount',
                jsonb_build_object('old', OLD.cost_amount, 'new', NEW.cost_amount)
            );
        ELSIF OLD.serial_number IS DISTINCT FROM NEW.serial_number THEN
            v_module := 'WAREHOUSE';
            v_description := format('Serie %s → %s', OLD.serial_number, NEW.serial_number);
            v_changes := jsonb_build_object(
                'serial_number',
                jsonb_build_object('old', OLD.serial_number, 'new', NEW.serial_number)
            );
        ELSE
            v_description := format('Serie %s: datos actualizados', NEW.serial_number);
            IF to_jsonb(OLD) IS DISTINCT FROM to_jsonb(NEW) THEN
                v_changes := to_jsonb(NEW);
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