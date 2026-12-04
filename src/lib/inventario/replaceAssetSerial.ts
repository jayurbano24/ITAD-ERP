import type { SupabaseClient } from '@supabase/supabase-js'
import { WAREHOUSE_REMARKETING } from '@/lib/inventario/warehouseCodes'
import { allocateWarehouseTransferCorrelative } from '@/lib/inventario/nextWarehouseTransferCorrelative'

export type ReplaceAssetSerialInput = {
  assetId: string
  expectedCurrentSerial: string
  newSerial: string
  reason: string
  /** Si se indica, traslada a esta bodega tras el cambio de serie (p. ej. BOD-REM). */
  destinationWarehouseCode?: string | null
}

export type ReplaceAssetSerialResult =
  | { success: true; assetId: string; oldSerial: string; newSerial: string; transferredTo?: string }
  | { success: false; error: string }

function normalizeSerial(s: string): string {
  return String(s || '').trim().toUpperCase()
}

/**
 * Reemplaza la serie de un activo con validaciones, ticket_items y auditoría.
 * No usa SQL directo desde el caller: opera vía cliente Supabase (mismo contrato que API de bodega).
 */
export async function replaceAssetSerial(
  supabase: SupabaseClient,
  input: ReplaceAssetSerialInput
): Promise<ReplaceAssetSerialResult> {
  const assetId = String(input.assetId || '').trim()
  const expectedCurrent = normalizeSerial(input.expectedCurrentSerial)
  const newSerial = normalizeSerial(input.newSerial)
  const reason = String(input.reason || '').trim()

  if (!assetId) return { success: false, error: 'assetId requerido' }
  if (!expectedCurrent || !newSerial) return { success: false, error: 'Serie actual y nueva son requeridas' }
  if (expectedCurrent === newSerial) return { success: false, error: 'La serie nueva es igual a la actual' }
  if (!reason) return { success: false, error: 'Indica el motivo del cambio de serie' }

  const { data: asset, error: assetError } = await supabase
    .from('assets')
    .select('id, serial_number, internal_tag, batch_id, specifications, current_warehouse_id, status')
    .eq('id', assetId)
    .maybeSingle()

  if (assetError || !asset) {
    return { success: false, error: assetError?.message || 'Activo no encontrado' }
  }

  const current = normalizeSerial(asset.serial_number || '')
  if (current !== expectedCurrent) {
    return {
      success: false,
      error: `La serie actual en sistema es "${asset.serial_number || '—'}", no "${input.expectedCurrentSerial}"`,
    }
  }

  const { data: conflict } = await supabase
    .from('assets')
    .select('id, serial_number')
    .ilike('serial_number', newSerial)

  const taken = (conflict || []).find(
    (row) => normalizeSerial(row.serial_number || '') === newSerial && row.id !== assetId
  )
  if (taken) {
    return {
      success: false,
      error: `La serie ${newSerial} ya está asignada a otro activo (${taken.id})`,
    }
  }

  const specs =
    asset.specifications && typeof asset.specifications === 'object'
      ? { ...(asset.specifications as Record<string, unknown>) }
      : {}

  const corrections = Array.isArray(specs.serial_corrections)
    ? [...(specs.serial_corrections as unknown[])]
    : []
  corrections.push({
    at: new Date().toISOString(),
    from: asset.serial_number,
    to: newSerial,
    reason,
  })
  specs.serial_corrections = corrections

  const internalTag = `AST-${newSerial}`.replace(/[^A-Z0-9\-]/gi, '').slice(0, 64)
  const now = new Date().toISOString()

  const { error: updateError } = await supabase
    .from('assets')
    .update({
      serial_number: newSerial,
      internal_tag: internalTag,
      specifications: specs,
      updated_at: now,
    })
    .eq('id', assetId)

  if (updateError) {
    return { success: false, error: updateError.message }
  }

  const { data: ticketItems } = await supabase.from('ticket_items').select('id').eq('asset_id', assetId)

  if (ticketItems?.length) {
    for (const ti of ticketItems) {
      await supabase
        .from('ticket_items')
        .update({
          collected_serial: newSerial,
          expected_serial: newSerial,
          updated_at: now,
        })
        .eq('id', ti.id)
    }
  }

  const description = `Corrección de serie: ${asset.serial_number} → ${newSerial}. ${reason}`

  const auditSerialRow = {
    action: 'UPDATE',
    module: 'WAREHOUSE',
    description,
    user_name: 'sistema',
    user_email: 'sistema@itad.gt',
    user_role: 'system',
    entity_type: 'ASSET',
    entity_id: assetId,
    entity_reference: newSerial,
    batch_id: asset.batch_id,
    asset_id: assetId,
    data_before: { serial_number: asset.serial_number, internal_tag: asset.internal_tag },
    data_after: { serial_number: newSerial, internal_tag: internalTag },
    changes_summary: {
      serial_number: { old: asset.serial_number, new: newSerial },
      reason,
    },
    additional_data: { operation: 'replace_asset_serial' },
    created_at: now,
  }
  const rpcAudit = await supabase.rpc('log_audit_event', {
    p_action: 'UPDATE',
    p_module: 'WAREHOUSE',
    p_description: description,
    p_entity_type: 'ASSET',
    p_entity_id: assetId,
    p_entity_reference: newSerial,
    p_batch_id: asset.batch_id,
    p_asset_id: assetId,
    p_data_before: auditSerialRow.data_before,
    p_data_after: auditSerialRow.data_after,
    p_changes_summary: auditSerialRow.changes_summary,
    p_additional_data: auditSerialRow.additional_data,
  })
  if (rpcAudit.error) {
    await supabase.from('audit_logs').insert(auditSerialRow)
  }

  let transferredTo: string | undefined

  const destCode = input.destinationWarehouseCode?.trim() || null
  if (destCode) {
    const { data: wh, error: whErr } = await supabase
      .from('warehouses')
      .select('id, name, code')
      .eq('code', destCode)
      .maybeSingle()

    if (whErr || !wh?.id) {
      return { success: false, error: `Bodega destino ${destCode} no encontrada` }
    }

    const assetUpdate: Record<string, unknown> = {
      current_warehouse_id: wh.id,
      location: destCode,
      last_transfer_date: now,
      updated_at: now,
    }
    if (destCode === WAREHOUSE_REMARKETING) {
      assetUpdate.status = 'ready_for_sale'
    }

    const { error: moveErr } = await supabase.from('assets').update(assetUpdate).eq('id', assetId)
    if (moveErr) {
      return { success: false, error: moveErr.message }
    }

    const correlative = await allocateWarehouseTransferCorrelative(supabase)
    await supabase.from('inventory_movements').insert({
      asset_id: assetId,
      from_warehouse_id: asset.current_warehouse_id,
      to_warehouse_id: wh.id,
      movement_type: 'transfer',
      transfer_date: now,
      notes: `${description} · Traslado a ${wh.name}`,
      reference_number: correlative,
    })

    const auditMoveRow = {
      action: 'MOVE',
      module: 'WAREHOUSE',
      description: `Traslado a ${wh.name} tras corrección de serie (${newSerial})`,
      user_name: 'sistema',
      user_email: 'sistema@itad.gt',
      user_role: 'system',
      entity_type: 'ASSET',
      entity_id: assetId,
      entity_reference: newSerial,
      asset_id: assetId,
      batch_id: asset.batch_id,
      changes_summary: { warehouse: { to: destCode }, reason },
      additional_data: { operation: 'transfer_after_serial_replace', correlative },
      created_at: now,
    }
    const rpcMove = await supabase.rpc('log_audit_event', {
      p_action: 'MOVE',
      p_module: 'WAREHOUSE',
      p_description: auditMoveRow.description,
      p_entity_type: 'ASSET',
      p_entity_id: assetId,
      p_entity_reference: newSerial,
      p_asset_id: assetId,
      p_changes_summary: auditMoveRow.changes_summary,
      p_additional_data: auditMoveRow.additional_data,
    })
    if (rpcMove.error) {
      await supabase.from('audit_logs').insert(auditMoveRow)
    }

    transferredTo = destCode
  }

  return {
    success: true,
    assetId,
    oldSerial: String(asset.serial_number || ''),
    newSerial,
    transferredTo,
  }
}