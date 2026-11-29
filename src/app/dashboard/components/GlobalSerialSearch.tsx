'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2, Search, Warehouse, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fetchGlobalSerialSearch } from '@/lib/inventario/fetchGlobalSerialSearch'
import type { GlobalSerialSearchResult } from '@/lib/inventario/globalSerialSearch.types'

type GlobalSerialSearchProps = {
  /** Barra compacta en el header del layout */
  variant?: 'compact' | 'hero'
  className?: string
}

export default function GlobalSerialSearch({
  variant = 'compact',
  className,
}: GlobalSerialSearchProps) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<GlobalSerialSearchResult[]>([])
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const runSearch = useCallback(async (term: string) => {
    const q = term.trim()
    if (q.length < 2) {
      setResults([])
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await fetchGlobalSerialSearch(q)
      if (data.error) {
        throw new Error(data.error)
      }
      setResults(data.results)
    } catch (e) {
      setResults([])
      const msg = e instanceof Error ? e.message : 'Error al buscar'
      setError(
        msg.includes('<!DOCTYPE') || msg.includes('Unexpected token')
          ? 'No se pudo conectar con el buscador. Recargue la página o actualice el despliegue.'
          : msg
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void runSearch(query)
    }, 280)
    return () => window.clearTimeout(t)
  }, [query, runSearch])

  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      if (!rootRef.current?.contains(ev.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const isHero = variant === 'hero'
  const showPanel = open && (query.trim().length >= 2 || loading || results.length > 0 || error)

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <div
        className={cn(
          'flex items-center gap-2 rounded-xl border bg-white dark:bg-[#1a1f2e] transition-colors',
          isHero
            ? 'w-full px-4 py-3 border-gray-200 dark:border-gray-700 shadow-sm'
            : 'w-full min-w-0 sm:min-w-[220px] md:min-w-[280px] max-w-md px-2.5 py-1.5 border-gray-200 dark:border-gray-800',
          open && 'border-indigo-400 dark:border-indigo-500/50 ring-1 ring-indigo-500/20'
        )}
      >
        <Search
          className={cn(
            'shrink-0 text-gray-400',
            isHero ? 'w-5 h-5' : 'w-4 h-4'
          )}
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder={
            isHero
              ? 'Buscar serie o tag en todas las bodegas…'
              : 'Serie / tag — todas las bodegas'
          }
          className={cn(
            'flex-1 min-w-0 bg-transparent text-gray-900 dark:text-white placeholder:text-gray-500 focus:outline-none',
            isHero ? 'text-sm' : 'text-xs'
          )}
          autoComplete="off"
          aria-label="Buscar serie en todas las bodegas"
        />
        {loading && <Loader2 className="w-4 h-4 shrink-0 animate-spin text-indigo-500" />}
        {query && !loading && (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setResults([])
              inputRef.current?.focus()
            }}
            className="p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            aria-label="Limpiar búsqueda"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {showPanel && (
        <div
          className={cn(
            'absolute z-50 mt-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#1a1f2e] shadow-xl overflow-hidden',
            isHero ? 'left-0 right-0' : 'left-0 w-[min(100vw-2rem,22rem)] sm:w-[26rem]'
          )}
        >
          {error && (
            <p className="px-3 py-2 text-xs text-red-500 border-b border-gray-100 dark:border-gray-800">
              {error}
            </p>
          )}
          {!loading && !error && results.length === 0 && query.trim().length >= 2 && (
            <p className="px-3 py-4 text-xs text-gray-500 text-center">
              No hay equipos con esa serie en ninguna bodega.
            </p>
          )}
          <ul className="max-h-[min(60vh,320px)] overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800">
            {results.map((r) => (
              <li key={r.id}>
                <Link
                  href={r.href}
                  onClick={() => setOpen(false)}
                  className="flex flex-col gap-0.5 px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      {r.serial}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-gray-500 shrink-0">
                      {r.statusLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-700 dark:text-gray-300 truncate">
                    {[r.manufacturer, r.model].filter(Boolean).join(' ') || 'Sin modelo'}
                    {r.assetType ? ` · ${r.assetType}` : ''}
                  </p>
                  <p className="text-[10px] text-gray-500 flex items-center gap-1">
                    <Warehouse className="w-3 h-3 shrink-0" />
                    {r.warehouseCode ? (
                      <>
                        <span className="font-mono text-purple-600 dark:text-purple-400">
                          {r.warehouseCode}
                        </span>
                        {r.warehouseName && (
                          <span className="truncate">— {r.warehouseName}</span>
                        )}
                      </>
                    ) : (
                      <span>Sin bodega asignada</span>
                    )}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}