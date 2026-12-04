import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { setSession } from '@/lib/supabase/session'
import {
  applyAssetReceptionFieldsUpdate,
  type ReceptionFieldsInput,
} from '@/lib/inventario/updateAssetReceptionFields'

/**
 * Actualiza color, clasificaciones, R2, specs de hardware y notas del activo.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      assetId?: string
    } & ReceptionFieldsInput

    const assetId = body.assetId?.trim() || ''
    if (!assetId) {
      return NextResponse.json({ error: 'assetId es requerido' }, { status: 400 })
    }

    const supabase = await createClient()
    await setSession(supabase)

    const result = await applyAssetReceptionFieldsUpdate(
      supabase,
      assetId,
      {
        color: body.color,
        r2Applicability: body.r2Applicability,
        dataSanitization: body.dataSanitization,
        classificationF: body.classificationF,
        classificationC: body.classificationC,
        assetType: body.assetType,
        receptionNotes: body.receptionNotes,
        hardwareSpecs: body.hardwareSpecs,
      },
      { partial: false }
    )

    if (!result.ok) {
      const status = result.error.includes('inválid') ? 400 : 500
      return NextResponse.json({ error: result.error }, { status })
    }

    return NextResponse.json({
      ok: true,
      color: body.color,
      r2Applicability: body.r2Applicability,
      dataSanitization: body.dataSanitization,
      classificationF: body.classificationF,
      classificationC: body.classificationC,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al guardar'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}