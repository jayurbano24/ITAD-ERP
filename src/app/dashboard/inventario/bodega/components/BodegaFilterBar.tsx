import Link from 'next/link'
import { Layers, Search } from 'lucide-react'
import { WAREHOUSE_LABELS } from '@/lib/inventario/warehouseCodes'
import type { RemarketingTab } from './RemarketingTabs'
import type { RepairStageKey } from '../actions'
import type { RepairWarehouseView } from './RepairWarehouseViewTabs'

type WarehouseOption = { id: string; code: string; name: string }

export type BodegaFilterBarProps = {
  gradeFilter?: string
  warehouseFilter?: string
  /** Modelo, lote, ticket, ubicación */
  searchTerm?: string
  /** Texto crudo de series múltiples (URL `serials`) */
  serialsFilter?: string
  isGeneralInventory: boolean
  isRemarketing: boolean
  isRepairWarehouse: boolean
  remTab: RemarketingTab
  repairTab: RepairStageKey
  repairView: RepairWarehouseView
  warehouses: WarehouseOption[]
  gradeOptions: string[]
  gradeLabels: Record<string, string>
  isFilterActive: boolean
}

export default function BodegaFilterBar({
  gradeFilter,
  warehouseFilter,
  searchTerm,
  serialsFilter,
  isGeneralInventory,
  isRemarketing,
  isRepairWarehouse,
  remTab,
  repairTab,
  repairView,
  warehouses,
  gradeOptions,
  gradeLabels,
  isFilterActive,
}: BodegaFilterBarProps) {
  const clearHref = `/dashboard/inventario/bodega${
    warehouseFilter
      ? `?warehouse=${warehouseFilter}${
          isRemarketing
            ? `&tab=${remTab}`
            : isRepairWarehouse
              ? `&tab=${repairTab}&view=${repairView}`
              : ''
        }`
      : ''
  }`

  return (
    <form
      className="bg-gray-50 dark:bg-[#1a1f2e] border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 shadow-sm"
      method="get"
    >
      <div className="flex flex-col xl:flex-row xl:items-end gap-2 xl:gap-2.5">
        <div className="flex flex-col sm:flex-row gap-2 xl:contents">
          <div className="flex flex-col gap-1 min-w-[120px] sm:w-36 shrink-0">
            <label className="text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 pl-0.5">
              Clasificación
            </label>
            <input type="hidden" name="grade" value={gradeFilter || ''} />
            <select
              name="grade_disabled"
              defaultValue={gradeFilter}
              disabled
              className="w-full h-9 bg-white dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 rounded-lg px-2.5 text-xs font-semibold text-gray-900 dark:text-white opacity-60 cursor-not-allowed"
            >
              <option value="">Todas</option>
              {gradeOptions.map((grade) => (
                <option key={grade} value={grade}>
                  {grade} — {gradeLabels[grade]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1 min-w-[140px] sm:w-44 shrink-0">
            <label className="text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 pl-0.5">
              Ubicación
            </label>
            {isGeneralInventory ? (
              <select
                name="warehouse"
                defaultValue={warehouseFilter || ''}
                className="w-full h-9 bg-white dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 rounded-lg px-2.5 text-xs font-semibold text-gray-900 dark:text-white"
              >
                <option value="">Todas las bodegas</option>
                {warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.code}>
                    {warehouse.code} — {warehouse.name}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <input type="hidden" name="warehouse" value={warehouseFilter || ''} />
                {isRemarketing && <input type="hidden" name="tab" value={remTab} />}
                {isRepairWarehouse && (
                  <>
                    <input type="hidden" name="tab" value={repairTab} />
                    <input type="hidden" name="view" value={repairView} />
                  </>
                )}
                <div
                  className="h-9 flex items-center w-full bg-white dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 rounded-lg px-2.5 text-xs font-semibold text-gray-900 dark:text-white truncate"
                  aria-readonly
                >
                  {warehouseFilter} —{' '}
                  {warehouses.find((w) => w.code === warehouseFilter)?.name ||
                    WAREHOUSE_LABELS[warehouseFilter || ''] ||
                    warehouseFilter}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
          <label className="text-[10px] font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400 pl-0.5">
            Series (varias)
          </label>
          <div className="relative">
            <Layers className="absolute left-2.5 top-2 w-3.5 h-3.5 text-indigo-400 pointer-events-none" />
            <textarea
              name="serials"
              defaultValue={serialsFilter}
              rows={2}
              placeholder="Pegar desde Excel — una o más series"
              className="w-full min-h-[36px] max-h-20 resize-y bg-white dark:bg-[#0f1419] border border-indigo-200 dark:border-indigo-900/50 rounded-lg pl-8 pr-2 py-1.5 text-[11px] font-mono font-semibold text-gray-900 dark:text-white placeholder:text-gray-500 focus:outline-none focus:border-indigo-500/60"
            />
          </div>
          <p className="text-[9px] text-gray-500 dark:text-gray-500 pl-0.5">
            Coma, espacio o salto de línea · coincide con cualquiera
          </p>
        </div>

        <div className="flex flex-col gap-1 flex-1 min-w-[140px]">
          <label className="text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 pl-0.5">
            Modelo o lote
          </label>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
            <input
              type="search"
              name="search"
              defaultValue={searchTerm}
              placeholder="Marca, lote, ticket…"
              className="w-full h-9 bg-white dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 rounded-lg pl-8 pr-2.5 text-xs font-semibold text-gray-900 dark:text-white placeholder:text-gray-500 focus:outline-none focus:border-indigo-500/60"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 sm:pb-0 sm:ml-auto">
          <button
            type="submit"
            className="h-9 px-4 rounded-lg text-[10px] font-black uppercase tracking-wide text-white bg-indigo-600 hover:bg-indigo-500 transition-colors"
          >
            Aplicar
          </button>
          {isFilterActive && (
            <Link
              href={clearHref}
              className="h-9 px-3 flex items-center rounded-lg border border-gray-200 dark:border-gray-700 text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              Limpiar
            </Link>
          )}
        </div>
      </div>
    </form>
  )
}