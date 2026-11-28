import { createClient } from '@/lib/supabase/server'
import { allocateWarehouseTransferCorrelative } from '@/lib/inventario/nextWarehouseTransferCorrelative'
import { NextResponse } from 'next/server'
import { setSession } from '@/lib/supabase/session'
import { WAREHOUSE_PENDING_WIPE, WAREHOUSE_REMARKETING } from '@/lib/inventario/warehouseCodes'

export async function POST(request: Request) {
    try {
        const supabase = await createClient()
        await setSession(supabase)
        const body = await request.json()
        const { assetIds, destinationWarehouseCode, reason, correlative, transferDate: providedTransferDate } = body

        if (!assetIds || !Array.isArray(assetIds) || assetIds.length === 0) {
            return NextResponse.json({ error: 'No se seleccionaron equipos' }, { status: 400 })
        }

        if (!destinationWarehouseCode) {
            return NextResponse.json({ error: 'Falta código de bodega destino' }, { status: 400 })
        }

        // 1. Obtener ID de la bodega destino
        const { data: warehouse, error: whError } = await supabase
            .from('warehouses')
            .select('id, name')
            .eq('code', destinationWarehouseCode)
            .single()

        if (whError || !warehouse) {
            return NextResponse.json({ error: 'Bodega destino no encontrada' }, { status: 404 })
        }

        // 1.5 Validar que los equipos no estén vendidos / destruidos / scrap
        const { data: assetsToCheck } = await supabase
            .from('assets')
            .select('id, status, serial_number, current_warehouse_id')
            .in('id', assetIds)

        const terminalAssets =
            assetsToCheck?.filter((a) =>
                ['destroyed', 'sold', 'scrapped'].includes(String(a.status || ''))
            ) || []
        if (terminalAssets.length > 0) {
            const serials = terminalAssets.map((a) => `${a.serial_number} (${a.status})`).join(', ')
            return NextResponse.json({
                error: `No se pueden mover equipos fuera de proceso: ${serials}`,
            }, { status: 400 })
        }

        // 2. Obtener bodega origen de los assets antes de actualizar
        const { data: assetsBeforeUpdate } = await supabase
            .from('assets')
            .select('id, current_warehouse_id, status, serial_number')
            .in('id', assetIds)

        const transferDate = providedTransferDate ? new Date(providedTransferDate).toISOString() : new Date().toISOString()

        const finalCorrelative = await allocateWarehouseTransferCorrelative(supabase)

        const assetUpdate: {
            current_warehouse_id: string
            last_transfer_date: string
            status?: string
        } = {
            current_warehouse_id: warehouse.id,
            last_transfer_date: transferDate,
        }
        // Cotización/venta solo listan equipos en BOD-REM con status ready_for_sale (ver ventas/actions.ts).
        if (destinationWarehouseCode === WAREHOUSE_REMARKETING) {
            assetUpdate.status = 'ready_for_sale'
        }
        if (destinationWarehouseCode === WAREHOUSE_PENDING_WIPE) {
            assetUpdate.status = 'received'
        }

        // 3. Actualizar assets con fecha de traslado
        const { error: updateError } = await supabase
            .from('assets')
            .update(assetUpdate)
            .in('id', assetIds)

        if (updateError) {
            console.error('Error updating assets:', updateError)
            return NextResponse.json({ error: 'Error al actualizar equipos' }, { status: 500 })
        }

        // 4. Registrar movimientos en inventory_movements con fecha de traslado
        const { data: { user } } = await supabase.auth.getUser()
        const movements = assetIds.map(assetId => {
            const asset = assetsBeforeUpdate?.find(a => a.id === assetId)
            return {
                asset_id: assetId,
                from_warehouse_id: asset?.current_warehouse_id || null,
                to_warehouse_id: warehouse.id,
                movement_type: 'transfer',
                transfer_date: transferDate,
                notes: reason || null,
                created_by: user?.id || null,
                reference_number: finalCorrelative
            }
        })

        const { error: movementsError } = await supabase
            .from('inventory_movements')
            .insert(movements)

        if (movementsError) {
            console.error('Error inserting movements:', movementsError)
        }

        // 5. Registrar Audit Log detallado
        try {
            const { AuditService } = await import('@/lib/services/audit-service')
            await AuditService.registrar({
                action: 'TRANSFER',
                module: 'WAREHOUSE',
                description: `Traslado masivo de ${assetIds.length} equipos a ${warehouse.name}`,
                entityType: 'ASSET',
                entityId: assetIds[0], // Usamos el primer ID como referencia
                entityReference: finalCorrelative,
                additionalData: {
                    asset_count: assetIds.length,
                    reason,
                    correlative: finalCorrelative,
                    correlative_preview: correlative || null,
                    destination: warehouse.name,
                    warehouse_id: warehouse.id
                }
            }, request)
        } catch (auditError) {
            console.error('Error recording audit:', auditError)
        }

        return NextResponse.json({
            success: true,
            count: assetIds.length,
            correlative: finalCorrelative,
            movementsRecorded: !movementsError,
        })
    } catch (error) {
        console.error('Error interno:', error)
        return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
    }
}
