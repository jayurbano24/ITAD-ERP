import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { executeGlobalSerialSearch } from '@/lib/inventario/globalSerialSearchCore'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: authData, error: authError } = await supabase.auth.getUser()

    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 401 })
    }
    if (!authData?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const q = request.nextUrl.searchParams.get('q') || ''
    const payload = await executeGlobalSerialSearch(supabase, q)

    if (payload.error) {
      return NextResponse.json({ error: payload.error }, { status: 500 })
    }

    return NextResponse.json({
      query: payload.query,
      count: payload.results.length,
      results: payload.results,
    })
  } catch (e) {
    console.error('[serial-search]', e)
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Error inesperado' },
      { status: 500 }
    )
  }
}