import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { setSession } from '@/lib/supabase/session'
import { replaceAssetSerial } from '@/lib/inventario/replaceAssetSerial'

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      assetId?: string
      expectedCurrentSerial?: string
      newSerial?: string
      reason?: string
      destinationWarehouseCode?: string | null
    }

    const supabase = await createClient()
    await setSession(supabase)

    const result = await replaceAssetSerial(supabase, {
      assetId: body.assetId || '',
      expectedCurrentSerial: body.expectedCurrentSerial || '',
      newSerial: body.newSerial || '',
      reason: body.reason || '',
      destinationWarehouseCode: body.destinationWarehouseCode ?? null,
    })

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    return NextResponse.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error inesperado'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}