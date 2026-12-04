import type { SupabaseClient } from '@supabase/supabase-js'
import { C_VALUES, F_VALUES } from '@/lib/classifications/workshopGrades'

const R2_VALUES = new Set(['C', 'U'])
const SANITIZATION_VALUES = new Set(['D1', 'D2'])

export type HardwareSpecsInput = {
  processor?: string | null
  processor_brand?: string | null
  processor_generation?: string | null
  processor_family?: string | null
  ram_capacity?: string | null
  ram_type?: string | null
  disk_capacity?: string | null
  disk_type?: string | null
  screen_size?: string | null
  keyboard_type?: string | null
  keyboard_version?: string | null
}

export type ReceptionFieldsInput = {
  color?: string | null
  r2Applicability?: string | null
  dataSanitization?: string | null
  classificationF?: string | null
  classificationC?: string | null
  assetType?: string | null
  receptionNotes?: string | null
  hardwareSpecs?: HardwareSpecsInput | null
}

export type ApplyReceptionFieldsOptions = {
  /** Si true, solo actualiza campos presentes en `input` (actualización parcial, p. ej. masiva). */
  partial?: boolean
}

function normalizeAssetType(raw: string | null | undefined): string | null {
  const t = (raw || '').trim()
  if (!t) return null
  const u = t.toUpperCase()
  if (u === 'LAPTOP' || u === 'LAP') return 'Laptop'
  if (u === 'DESKTOP' || u === 'PC') return 'Desktop'
  if (u === 'SERVIDOR' || u === 'SERVER') return 'Servidor'
  return t
}

const trimOrNull = (v: string | null | undefined) => {
  const t = (v || '').trim()
  return t || null
}

function fieldProvided(input: ReceptionFieldsInput, key: keyof ReceptionFieldsInput, partial: boolean): boolean {
  if (!partial) return true
  return Object.prototype.hasOwnProperty.call(input, key)
}

export function validateReceptionFieldsInput(
  input: ReceptionFieldsInput,
  options?: ApplyReceptionFieldsOptions
): { ok: true; normalized: ReceptionFieldsInput } | { ok: false; error: string } {
  const partial = options?.partial === true

  const r2 =
    fieldProvided(input, 'r2Applicability', partial)
      ? (input.r2Applicability || '').trim().toUpperCase() || null
      : undefined
  const sanitization =
    fieldProvided(input, 'dataSanitization', partial)
      ? (input.dataSanitization || '').trim().toUpperCase() || null
      : undefined
  const classF =
    fieldProvided(input, 'classificationF', partial)
      ? (input.classificationF || '').trim().toUpperCase() || null
      : undefined
  const classC =
    fieldProvided(input, 'classificationC', partial)
      ? (input.classificationC || '').trim().toUpperCase() || null
      : undefined

  if (r2 && !R2_VALUES.has(r2)) {
    return { ok: false, error: 'R2 inválido. Use C o U' }
  }
  if (sanitization && !SANITIZATION_VALUES.has(sanitization)) {
    return { ok: false, error: 'Sanitización inválida. Use D1 o D2' }
  }
  if (classF && !F_VALUES.has(classF)) {
    return { ok: false, error: 'Clasificación F inválida. Use F1–F6' }
  }
  if (classC && !C_VALUES.has(classC)) {
    return { ok: false, error: 'Clasificación C inválida. Use C0–C9' }
  }

  const normalized: ReceptionFieldsInput = {}
  if (fieldProvided(input, 'color', partial)) {
    normalized.color = trimOrNull(input.color)
  }
  if (fieldProvided(input, 'r2Applicability', partial)) {
    normalized.r2Applicability = r2 ?? null
  }
  if (fieldProvided(input, 'dataSanitization', partial)) {
    normalized.dataSanitization = sanitization ?? null
  }
  if (fieldProvided(input, 'classificationF', partial)) {
    normalized.classificationF = classF ?? null
  }
  if (fieldProvided(input, 'classificationC', partial)) {
    normalized.classificationC = classC ?? null
  }
  if (fieldProvided(input, 'assetType', partial)) {
    normalized.assetType =
      input.assetType !== undefined ? normalizeAssetType(input.assetType) : undefined
  }
  if (fieldProvided(input, 'receptionNotes', partial)) {
    normalized.receptionNotes =
      input.receptionNotes !== undefined ? trimOrNull(input.receptionNotes) : undefined
  }
  if (fieldProvided(input, 'hardwareSpecs', partial) && input.hardwareSpecs) {
    normalized.hardwareSpecs = input.hardwareSpecs
  }

  return { ok: true, normalized }
}

export async function applyAssetReceptionFieldsUpdate(
  supabase: SupabaseClient,
  assetId: string,
  input: ReceptionFieldsInput,
  options?: ApplyReceptionFieldsOptions
): Promise<{ ok: true } | { ok: false; error: string }> {
  const partial = options?.partial === true
  const validated = validateReceptionFieldsInput(input, options)
  if (!validated.ok) {
    return { ok: false, error: validated.error }
  }
  const body = validated.normalized

  const { data: asset, error: assetError } = await supabase
    .from('assets')
    .select('id, serial_number, specifications, color')
    .eq('id', assetId)
    .maybeSingle()

  if (assetError || !asset) {
    return { ok: false, error: assetError?.message || 'Activo no encontrado' }
  }

  const specs = (asset.specifications || {}) as Record<string, unknown>
  const workshop = (specs.workshop_classifications || {}) as Record<string, unknown>
  const existingHw = (specs.hardware_specs || {}) as Record<string, unknown>

  const hwIn = body.hardwareSpecs
  const nextHw = hwIn
    ? {
        ...existingHw,
        processor: trimOrNull(hwIn.processor) ?? existingHw.processor ?? null,
        processor_brand: trimOrNull(hwIn.processor_brand) ?? existingHw.processor_brand ?? null,
        processor_generation:
          trimOrNull(hwIn.processor_generation) ?? existingHw.processor_generation ?? null,
        processor_family:
          trimOrNull(hwIn.processor_family) ?? existingHw.processor_family ?? null,
        ram_capacity: trimOrNull(hwIn.ram_capacity) ?? existingHw.ram_capacity ?? null,
        ram_type: trimOrNull(hwIn.ram_type) ?? existingHw.ram_type ?? null,
        disk_capacity: trimOrNull(hwIn.disk_capacity) ?? existingHw.disk_capacity ?? null,
        disk_type: trimOrNull(hwIn.disk_type) ?? existingHw.disk_type ?? null,
        screen_size: trimOrNull(hwIn.screen_size) ?? existingHw.screen_size ?? null,
        keyboard_type: trimOrNull(hwIn.keyboard_type) ?? existingHw.keyboard_type ?? null,
        keyboard_version:
          trimOrNull(hwIn.keyboard_version) ?? existingHw.keyboard_version ?? null,
      }
    : existingHw

  const notes =
    body.receptionNotes !== undefined
      ? trimOrNull(body.receptionNotes)
      : (specs.reception_notes as string | null | undefined) ?? null

  const nextWorkshop = { ...workshop }
  if (fieldProvided(body, 'r2Applicability', partial)) {
    nextWorkshop.r2_applicability = body.r2Applicability ?? null
  }
  if (fieldProvided(body, 'dataSanitization', partial)) {
    nextWorkshop.data_sanitization = body.dataSanitization ?? null
  }
  if (fieldProvided(body, 'classificationF', partial)) {
    nextWorkshop.f = body.classificationF ?? workshop.f ?? null
  }
  if (fieldProvided(body, 'classificationC', partial)) {
    nextWorkshop.c = body.classificationC ?? workshop.c ?? null
  }

  const nextSpecs = {
    ...specs,
    reception_notes: fieldProvided(body, 'receptionNotes', partial) ? notes : specs.reception_notes,
    hardware_specs: hwIn ? nextHw : existingHw,
    workshop_classifications: nextWorkshop,
  }

  const assetPatch: Record<string, unknown> = {
    specifications: nextSpecs,
    updated_at: new Date().toISOString(),
  }
  if (fieldProvided(body, 'color', partial)) {
    assetPatch.color = body.color ?? null
  }
  if (fieldProvided(body, 'assetType', partial) && body.assetType !== undefined) {
    assetPatch.asset_type = body.assetType
  }

  const { error: updateError } = await supabase.from('assets').update(assetPatch).eq('id', assetId)

  if (updateError) {
    return { ok: false, error: updateError.message }
  }

  const { data: ticketItem } = await supabase
    .from('ticket_items')
    .select('id, reception_metadata')
    .eq('asset_id', assetId)
    .maybeSingle()

  if (ticketItem?.id) {
    const meta = (ticketItem.reception_metadata || {}) as Record<string, unknown>
    const ticketPatch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }
    if (fieldProvided(body, 'color', partial)) {
      ticketPatch.color = body.color ?? null
    }
    if (fieldProvided(body, 'classificationF', partial)) {
      ticketPatch.classification_f = body.classificationF ?? null
    }
    if (fieldProvided(body, 'classificationC', partial)) {
      ticketPatch.classification_c = body.classificationC ?? null
    }
    const metaPatch = { ...meta }
    if (fieldProvided(body, 'color', partial)) {
      metaPatch.color_detail = body.color ?? null
    }
    if (fieldProvided(body, 'r2Applicability', partial)) {
      metaPatch.r2_applicability = body.r2Applicability ?? null
    }
    if (fieldProvided(body, 'dataSanitization', partial)) {
      metaPatch.data_sanitization = body.dataSanitization ?? null
    }
    if (hwIn) {
      ticketPatch.processor = nextHw.processor
      ticketPatch.ram_capacity = nextHw.ram_capacity
      ticketPatch.ram_type = nextHw.ram_type
      ticketPatch.disk_capacity = nextHw.disk_capacity
      ticketPatch.disk_type = nextHw.disk_type
      ticketPatch.keyboard_type = nextHw.keyboard_type
      ticketPatch.keyboard_version = nextHw.keyboard_version
      metaPatch.screen_size = nextHw.screen_size
      metaPatch.processor_brand = nextHw.processor_brand
      metaPatch.processor_generation = nextHw.processor_generation
      metaPatch.processor_family = nextHw.processor_family
    }
    ticketPatch.reception_metadata = metaPatch
    if (fieldProvided(body, 'receptionNotes', partial)) {
      ticketPatch.observations = notes
    }
    if (fieldProvided(body, 'assetType', partial) && body.assetType !== undefined) {
      ticketPatch.product_type = body.assetType
      if (body.assetType) {
        const { data: catalogType } = await supabase
          .from('catalog_product_types')
          .select('id')
          .ilike('name', body.assetType)
          .maybeSingle()
        if (catalogType?.id) {
          ticketPatch.product_type_id = catalogType.id
        }
      } else {
        ticketPatch.product_type_id = null
      }
    }
    await supabase.from('ticket_items').update(ticketPatch).eq('id', ticketItem.id)
  }

  return { ok: true }
}