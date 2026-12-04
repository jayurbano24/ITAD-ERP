import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { setSession } from '@/lib/supabase/session'
import {
  applyAssetReceptionFieldsUpdate,
  type HardwareSpecsInput,
  type ReceptionFieldsInput,
  validateReceptionFieldsInput,
} from '@/lib/inventario/updateAssetReceptionFields'

function buildPartialPayload(body: Record<string, unknown>): ReceptionFieldsInput {
  const payload: ReceptionFieldsInput = {}
  const keys = [
    'color',
    'r2Applicability',
    'dataSanitization',
    'classificationF',
    'classificationC',
    'assetType',
    'receptionNotes',
  ] as const
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(body, key)) {
      payload[key] = (body[key] as string | null) ?? null
    }
  }
  if (body.hardwareSpecs && typeof body.hardwareSpecs === 'object') {
    payload.hardwareSpecs = body.hardwareSpecs as HardwareSpecsInput
  }
  return payload
}

function hasAnyField(payload: ReceptionFieldsInput): boolean {
  return Object.keys(payload).length > 0
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>
    const assetIds = Array.isArray(body.assetIds) ? body.assetIds.map(String) : []
    if (!assetIds.length) {
      return NextResponse.json({ error: 'assetIds es requerido' }, { status: 400 })
    }

    const partialPayload = buildPartialPayload(body)
    if (!hasAnyField(partialPayload)) {
      return NextResponse.json(
        { error: 'Completa al menos un campo de características para aplicar' },
        { status: 400 }
      )
    }

    const validated = validateReceptionFieldsInput(partialPayload, { partial: true })
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 })
    }

    const supabase = await createClient()
    await setSession(supabase)

    let updated = 0
    const errors: string[] = []

    for (const assetId of assetIds) {
      const id = assetId.trim()
      if (!id) continue
      const result = await applyAssetReceptionFieldsUpdate(supabase, id, validated.normalized, {
        partial: true,
      })
      if (result.ok) {
        updated += 1
      } else {
        errors.push(`${id}: ${result.error}`)
      }
    }

    if (updated === 0) {
      return NextResponse.json(
        { error: errors[0] || 'No se pudo actualizar ningún equipo' },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      updated,
      failed: errors.length,
      errors: errors.length ? errors.slice(0, 5) : undefined,
      message: `Características aplicadas a ${updated} equipo(s)`,
    })
  } catch (error) {
    console.error('[set-selected-reception-fields]', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error inesperado' },
      { status: 500 }
    )
  }
}