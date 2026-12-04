'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ExternalLink, Package } from 'lucide-react'
import { useToast } from '@/context/ToastContext'
import type { RepairStageTab } from './RepairStageTabs'
import ExcelColumnFilter from './ExcelColumnFilter'
import BodegaTablePagination from './BodegaTablePagination'
import {
  collectRepairBoardOptions,
  repairBoardCellValue,
  repairBoardMatchesFilters,
  repairStageLabel,
  repairStatusLabel,
  type RepairBoardColumnId,
} from '../lib/repairStageBoardFilters'
import {
  DEFAULT_REPAIR_FLOW_PAGE_SIZE,
  REPAIR_FLOW_PAGE_SIZE_OPTIONS,
  type RepairFlowPageSize,
} from '../lib/repairFlowTablePagination'

export type RepairBoardRow = {
  assetId: string
  serial: string
  manufacturer: string
  model: string
  assetType: string
  workOrderId: string | null
  workOrderNumber: string | null
  status: string
  stage: RepairStageTab
  updatedAt: string | null
}

const FILTER_COLUMNS: { id: RepairBoardColumnId; label: string; align?: 'left' | 'center' }[] = [
  { id: 'serial', label: 'Serie' },
  { id: 'product', label: 'Marca / Modelo' },
  { id: 'tipo', label: 'Tipo', align: 'center' },
  { id: 'os', label: 'OS', align: 'center' },
  { id: 'status', label: 'Estado' },
  { id: 'stage', label: 'Etapa' },
]

export default function RepairStageBoard({
  rows,
  stage,
}: {
  rows: RepairBoardRow[]
  stage: RepairStageTab
}) {
  const router = useRouter()
  const { toast } = useToast()
  const [sendingToRemarketingId, setSendingToRemarketingId] = useState<string | null>(null)
  const [columnFilters, setColumnFilters] = useState<Record<string, Set<string> | null>>({})
  const [sortState, setSortState] = useState<{
    columnId: RepairBoardColumnId
    dir: 'asc' | 'desc'
  } | null>({ columnId: 'serial', dir: 'asc' })
  const [pageSize, setPageSize] = useState<RepairFlowPageSize>(DEFAULT_REPAIR_FLOW_PAGE_SIZE)
  const [page, setPage] = useState(1)

  const setColumnSort = useCallback(
    (columnId: RepairBoardColumnId, dir: 'asc' | 'desc') => {
      setSortState({ columnId, dir })
      setPage(1)
    },
    []
  )

  useEffect(() => {
    setPage(1)
  }, [columnFilters, pageSize, rows.length])

  const filteredRows = useMemo(() => {
    const filtered = rows.filter((row) =>
      repairBoardMatchesFilters(row, columnFilters)
    )
    if (!sortState) return filtered
    const factor = sortState.dir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      const va = repairBoardCellValue(a, sortState.columnId)
      const vb = repairBoardCellValue(b, sortState.columnId)
      return (
        va.localeCompare(vb, 'es', { numeric: true, sensitivity: 'base' }) * factor
      )
    })
  }, [rows, columnFilters, sortState])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageFrom = filteredRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1
  const pageTo = Math.min(safePage * pageSize, filteredRows.length)
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize)

  const sendToRemarketing = useCallback(
    async (row: RepairBoardRow) => {
      const confirmed = window.confirm(
        `¿Enviar ${row.serial} directamente a Bodega Remarketing?\n\nEl equipo saldrá del flujo de reparación. Si tiene OS abierta, se cerrará como enviado a venta.`
      )
      if (!confirmed) return

      setSendingToRemarketingId(row.assetId)
      try {
        const response = await fetch('/api/inventario/bodega/send-to-remarketing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ assetIds: [row.assetId] }),
        })
        const result = await response.json()
        if (!response.ok) {
          throw new Error(result.error || 'No se pudo enviar a Remarketing')
        }

        toast.success(
          'Enviado a Remarketing',
          result.message ||
            `${row.serial} trasladado a BOD-REM${
              result.workOrdersClosed ? ` · OS cerrada(s): ${result.workOrdersClosed}` : ''
            }`
        )
        router.refresh()
      } catch (error) {
        toast.error('Error', error instanceof Error ? error.message : 'Error al enviar')
      } finally {
        setSendingToRemarketingId(null)
      }
    },
    [router, toast]
  )

  const columnOptions = useMemo(() => {
    const opts: Record<RepairBoardColumnId, string[]> = {
      serial: [],
      product: [],
      tipo: [],
      os: [],
      status: [],
      stage: [],
    }
    FILTER_COLUMNS.forEach(({ id }) => {
      opts[id] = collectRepairBoardOptions(rows, id)
    })
    return opts
  }, [rows])

  if (rows.length === 0) {
    return (
      <div className="rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-800 p-12 text-center">
        <p className="text-lg font-black uppercase tracking-tight text-gray-900 dark:text-white">
          Sin equipos en {repairStageLabel(stage)}
        </p>
        <p className="text-sm text-gray-500 mt-2">
          Traslada equipos a Por Reparación o avanza la etapa desde el Taller.
        </p>
      </div>
    )
  }

  return (
    <div className="bg-white dark:bg-[#1a1f2e] border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 dark:bg-[#0f1419] border-b border-gray-100 dark:border-gray-800">
              {FILTER_COLUMNS.map((col) => (
                <th
                  key={col.id}
                  className={cnHeader(col.align)}
                >
                  <ExcelColumnFilter
                    label={col.label}
                    options={columnOptions[col.id]}
                    selected={columnFilters[col.id] ?? null}
                    onChange={(next) => {
                      setColumnFilters((prev) => ({ ...prev, [col.id]: next }))
                      setPage(1)
                    }}
                    sortDir={
                      sortState?.columnId === col.id ? sortState.dir : null
                    }
                    onSort={(dir) => setColumnSort(col.id, dir)}
                    align={col.align}
                  />
                </th>
              ))}
              <th className="text-right px-4 py-2 text-[10px] font-black uppercase tracking-widest text-gray-500">
                Acción
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
            {pagedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={FILTER_COLUMNS.length + 1}
                  className="px-4 py-10 text-center text-sm text-gray-500"
                >
                  Ningún equipo coincide con los filtros de columna.
                </td>
              </tr>
            ) : (
              pagedRows.map((row) => (
                <tr key={row.assetId} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                  <td className="px-4 py-3 font-mono font-bold text-indigo-600 dark:text-indigo-400 text-xs">
                    {row.serial}
                  </td>
                  <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">
                    {row.manufacturer} {row.model}
                  </td>
                  <td className="px-4 py-3 text-gray-500 uppercase text-xs font-bold text-center">
                    {row.assetType}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-bold text-gray-700 dark:text-gray-300 text-center">
                    {row.workOrderNumber || 'Sin OS'}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-[10px] font-black uppercase tracking-wider text-gray-600 dark:text-gray-300">
                      {repairStatusLabel(row.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-bold text-gray-600 dark:text-gray-300">
                    {repairStageLabel(row.stage)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:justify-end">
                      {row.workOrderId ? (
                        <Link
                          href={`/dashboard/taller?wo=${row.workOrderId}`}
                          className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-600 hover:text-emerald-500"
                        >
                          Taller
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      ) : (
                        <Link
                          href="/dashboard/taller"
                          className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-600"
                        >
                          Crear OS
                        </Link>
                      )}
                      <button
                        type="button"
                        disabled={sendingToRemarketingId === row.assetId}
                        onClick={() => sendToRemarketing(row)}
                        className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-indigo-600 hover:text-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Package className="w-3.5 h-3.5" />
                        {sendingToRemarketingId === row.assetId ? 'Enviando…' : 'Remarketing'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <BodegaTablePagination
        sectionKey={`repair-flow-${stage}`}
        filteredCount={filteredRows.length}
        pageFrom={pageFrom}
        pageTo={pageTo}
        pageSize={pageSize}
        pageSizeOptions={REPAIR_FLOW_PAGE_SIZE_OPTIONS}
        countLabel="equipos"
        onPageSizeChange={(size) => {
          if ((REPAIR_FLOW_PAGE_SIZE_OPTIONS as readonly number[]).includes(size)) {
            setPageSize(size as RepairFlowPageSize)
            setPage(1)
          }
        }}
        safePage={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  )
}

function cnHeader(align?: 'left' | 'center') {
  return align === 'center'
    ? 'px-2 py-2 text-center'
    : 'px-2 py-2 text-left'
}