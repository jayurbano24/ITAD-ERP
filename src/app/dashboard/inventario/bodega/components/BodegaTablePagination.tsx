'use client'

import { BODEGA_PAGE_SIZE_OPTIONS } from '../lib/tablePagination'

type BodegaTablePaginationProps = {
  sectionKey: string
  filteredCount: number
  pageFrom: number
  pageTo: number
  pageSize: number
  pageSizeOptions?: readonly number[]
  countLabel?: string
  onPageSizeChange: (size: number) => void
  safePage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export default function BodegaTablePagination({
  sectionKey,
  filteredCount,
  pageFrom,
  pageTo,
  pageSize,
  pageSizeOptions = BODEGA_PAGE_SIZE_OPTIONS,
  countLabel = 'equipos',
  onPageSizeChange,
  safePage,
  totalPages,
  onPageChange,
}: BodegaTablePaginationProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-gray-200 dark:border-gray-700 px-4 py-2.5 bg-gray-50/90 dark:bg-[#131820]">
      <p className="text-[10px] font-bold text-gray-600 dark:text-gray-400 tabular-nums uppercase tracking-wide">
        {filteredCount === 0
          ? `0 ${countLabel}`
          : `Mostrando ${pageFrom}–${pageTo} de ${filteredCount}`}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`bodega-page-size-${sectionKey}`}>
          Filas por página
        </label>
        <select
          id={`bodega-page-size-${sectionKey}`}
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="h-8 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#1a1f2e] px-2 text-[10px] font-bold text-gray-800 dark:text-gray-200"
          title="Filas por página"
        >
          {pageSizeOptions.map((n) => (
            <option key={n} value={n}>
              {n} / página
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-600 text-[10px] font-bold disabled:opacity-40 hover:bg-white dark:hover:bg-[#1a1f2e] text-gray-800 dark:text-gray-200"
        >
          Anterior
        </button>
        <span className="text-[10px] font-black text-gray-700 dark:text-gray-300 tabular-nums min-w-[88px] text-center">
          Página {safePage} / {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="h-8 px-3 rounded-lg border border-gray-200 dark:border-gray-600 text-[10px] font-bold disabled:opacity-40 hover:bg-white dark:hover:bg-[#1a1f2e] text-gray-800 dark:text-gray-200"
        >
          Siguiente
        </button>
      </div>
    </div>
  )
}