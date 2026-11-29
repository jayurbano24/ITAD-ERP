import type { GlobalSerialSearchPayload } from '@/lib/inventario/globalSerialSearch.types'
import { normalizeSerialSearchResults } from '@/lib/inventario/normalizeSerialSearchResults'

/** Búsqueda vía API REST (evita Server Actions en el cliente). */
export async function fetchGlobalSerialSearch(
  q: string
): Promise<GlobalSerialSearchPayload> {
  try {
    const res = await fetch(
      `/api/inventario/serial-search?q=${encodeURIComponent(q)}`,
      { credentials: 'same-origin', cache: 'no-store' }
    )

    const contentType = res.headers.get('content-type') ?? ''
    if (!contentType.includes('application/json')) {
      const snippet = (await res.text()).trim().slice(0, 80)
      if (snippet.startsWith('<!DOCTYPE') || snippet.startsWith('<html')) {
        return {
          query: q,
          results: [],
          error:
            'El buscador aún no está en este despliegue. Espere la actualización o recargue.',
        }
      }
      return { query: q, results: [], error: 'Respuesta inválida del servidor' }
    }

    let body: unknown
    try {
      body = await res.json()
    } catch {
      return { query: q, results: [], error: 'No se pudo leer la respuesta' }
    }

    if (!body || typeof body !== 'object') {
      return { query: q, results: [], error: 'Respuesta vacía del servidor' }
    }

    const record = body as Record<string, unknown>
    if (!res.ok) {
      const err =
        typeof record.error === 'string' ? record.error : 'Error al buscar'
      return { query: q, results: [], error: err }
    }

    const query = typeof record.query === 'string' ? record.query : q
    const results = normalizeSerialSearchResults(record.results)

    return { query, results, error: null }
  } catch (e) {
    return {
      query: q,
      results: [],
      error: e instanceof Error ? e.message : 'Error de red al buscar',
    }
  }
}