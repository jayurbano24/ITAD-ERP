import { NextRequest, NextResponse } from 'next/server'
import { sendRepairFlowAssetsToRemarketing } from '@/app/dashboard/inventario/bodega/actions'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const assetIds = Array.isArray(body.assetIds) ? body.assetIds : []
    const reason = typeof body.reason === 'string' ? body.reason : undefined

    if (!assetIds.length) {
      return NextResponse.json({ error: 'assetIds es requerido' }, { status: 400 })
    }

    const result = await sendRepairFlowAssetsToRemarketing(assetIds, { reason })
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      moved: result.moved ?? assetIds.length,
      workOrdersClosed: result.workOrdersClosed ?? 0,
      message: `Enviados a Remarketing: ${result.moved ?? assetIds.length} equipo(s)`,
    })
  } catch (error) {
    console.error('[send-to-remarketing]', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error inesperado' },
      { status: 500 }
    )
  }
}