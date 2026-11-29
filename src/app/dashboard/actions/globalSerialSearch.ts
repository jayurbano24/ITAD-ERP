'use server'

import { createClient } from '@/lib/supabase/server'
import { executeGlobalSerialSearch } from '@/lib/inventario/globalSerialSearchCore'
import type { GlobalSerialSearchResult } from '@/lib/inventario/globalSerialSearch.types'

export type { GlobalSerialSearchResult }

export async function searchSerialsGlobal(rawQuery: string): Promise<{
  query: string
  results: GlobalSerialSearchResult[]
  error: string | null
}> {
  try {
    const supabase = await createClient()
    const { data: authData, error: authError } = await supabase.auth.getUser()

    if (authError) {
      return { query: rawQuery, results: [], error: authError.message }
    }
    if (!authData?.user) {
      return { query: rawQuery, results: [], error: 'No autorizado' }
    }

    return await executeGlobalSerialSearch(supabase, rawQuery)
  } catch (e) {
    console.error('[searchSerialsGlobal]', e)
    return {
      query: rawQuery,
      results: [],
      error: e instanceof Error ? e.message : 'Error inesperado al buscar',
    }
  }
}