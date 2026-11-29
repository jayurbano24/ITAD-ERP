'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Package, Printer } from 'lucide-react'
import type { FilteredAsset } from '../actions'
import ExcelColumnFilter from '../../bodega/components/ExcelColumnFilter'
import BodegaTablePagination from '../../bodega/components/BodegaTablePagination'
import {
  BODEGA_PAGE_SIZE_OPTIONS,
  DEFAULT_BODEGA_PAGE_SIZE,
  type BodegaPageSize,
} from '../../bodega/lib/tablePagination'
import {
  activoMatchesFilters,
  collectActivoOptions,
  getEstadoBadges,
  getWorkshopRecLabel,
  summarizeHardwareSpecs,
  type ActivoColumnId,
} from '../lib/activoDisplay'

type ActivosTableProps = {
  assets: FilteredAsset[]
}

const FILTER_COLUMNS: { id: ActivoColumnId; label: string; align?: 'left' | 'center' }[] = [
  { id: 'serial', label: 'Serial / Tag' },
  { id: 'product', label: 'Producto' },
  { id: 'box', label: 'Caja', align: 'center' },
  { id: 'bodega', label: 'Bodega' },
  { id: 'ubicacion', label: 'Ubic. lote', align: 'center' },
  { id: 'transporte', label: 'Transporte', align: 'center' },
  { id: 'batch', label: 'Lote' },
  { id: 'rec', label: 'Clasif. REC', align: 'center' },
  { id: 'estado', label: 'Estado' },
]

function getWorkshopFc(specifications?: Record<string, unknown> | null) {
  if (!specifications || typeof specifications !== 'object') return { f: undefined as string | undefined, c: undefined as string | undefined }
  const raw = (specifications as Record<string, unknown>).workshop_classifications
  if (!raw || typeof raw !== 'object') return { f: undefined, c: undefined }
  const wc = raw as Record<string, unknown>
  return {
    f: typeof wc.f === 'string' ? wc.f : undefined,
    c: typeof wc.c === 'string' ? wc.c : undefined,
  }
}

export default function ActivosTable({ assets }: ActivosTableProps) {
  const [columnFilters, setColumnFilters] = useState<Record<string, Set<string> | null>>({})
  const [pageSize, setPageSize] = useState<BodegaPageSize>(DEFAULT_BODEGA_PAGE_SIZE)
  const [page, setPage] = useState(1)

  const activeFilterCount = useMemo(
    () => Object.values(columnFilters).filter((v) => v !== null).length,
    [columnFilters]
  )

  const filteredAssets = useMemo(
    () => assets.filter((a) => activoMatchesFilters(a, columnFilters)),
    [assets, columnFilters]
  )

  const totalPages = Math.max(1, Math.ceil(filteredAssets.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageFrom = filteredAssets.length === 0 ? 0 : (safePage - 1) * pageSize + 1
  const pageTo = Math.min(safePage * pageSize, filteredAssets.length)
  const paginated = filteredAssets.slice((safePage - 1) * pageSize, safePage * pageSize)

  const setColumnFilter = (id: string, next: Set<string> | null) => {
    setColumnFilters((prev) => ({ ...prev, [id]: next }))
    setPage(1)
  }

  const clearFilters = () => {
    setColumnFilters({})
    setPage(1)
  }

  return (
    <div className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-surface-800 bg-surface-950/50">
        <p className="text-[10px] font-bold uppercase tracking-wide text-surface-500">
          {activeFilterCount > 0
            ? `${filteredAssets.length} de ${assets.length} equipos (filtros activos)`
            : `${assets.length} equipos`}
        </p>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-[10px] font-bold uppercase text-indigo-400 hover:text-indigo-300"
          >
            Limpiar filtros ({activeFilterCount})
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="bg-surface-850 border-b border-surface-700 whitespace-nowrap">
              {FILTER_COLUMNS.map((col) => (
                <th
                  key={col.id}
                  className={`px-2 py-2 text-[10px] font-black uppercase ${
                    col.align === 'center' ? 'text-center' : 'text-left'
                  }`}
                >
                  <ExcelColumnFilter
                    label={col.label}
                    options={collectActivoOptions(assets, col.id)}
                    selected={columnFilters[col.id] ?? null}
                    onChange={(next) => setColumnFilter(col.id, next)}
                    align={col.align ?? 'left'}
                    labelClassName="text-surface-400"
                    inactiveFilterClassName="text-surface-500"
                  />
                </th>
              ))}
              <th className="text-center px-2 py-2 text-surface-400 text-[10px] font-black uppercase">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-800">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={FILTER_COLUMNS.length + 1} className="px-6 py-12 text-center">
                  <Package className="w-12 h-12 text-surface-700 mx-auto mb-3" />
                  <p className="text-surface-400">
                    {assets.length === 0 ? 'No se encontraron activos' : 'Ningún equipo coincide con los filtros'}
                  </p>
                </td>
              </tr>
            ) : (
              paginated.map((asset) => {
                const recLabel = getWorkshopRecLabel(asset)
                const hardwareSummary = summarizeHardwareSpecs(asset.specifications)
                const { f, c } = getWorkshopFc(asset.specifications)
                const estadoBadges = getEstadoBadges(asset)

                return (
                  <tr key={asset.id} className="hover:bg-surface-800/50 transition-colors">
                    <td className="px-2 py-2">
                      <p className="text-white font-mono text-xs">{asset.serial_number || 'Sin serial'}</p>
                      <p className="text-surface-500 text-[10px]">{asset.internal_tag}</p>
                    </td>
                    <td className="px-2 py-2">
                      <p className="text-white text-xs">
                        {asset.manufacturer} {asset.model}
                      </p>
                      <p className="text-surface-500 text-[10px]">{asset.asset_type}</p>
                    </td>
                    <td className="px-2 py-2 text-center">
                      {asset.box_number && asset.box_number > 0 ? (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                          {asset.box_number}
                        </span>
                      ) : (
                        <span className="text-surface-600 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-xs text-indigo-300 font-mono max-w-[140px]">
                      {asset.warehouse_code ? (
                        <span title={asset.warehouse_name ?? undefined}>
                          {asset.warehouse_code}
                          {asset.warehouse_name && (
                            <span className="block text-[10px] text-surface-500 font-sans truncate">
                              {asset.warehouse_name}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-surface-600">—</span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-center text-[10px] text-purple-400 font-mono">
                      {asset.batch_location || <span className="text-surface-600">—</span>}
                    </td>
                    <td className="px-2 py-2 text-center text-[10px]">
                      {asset.driver_name ? (
                        <div>
                          <span className="text-green-400">{asset.driver_name}</span>
                          {asset.vehicle_plate && (
                            <span className="block text-surface-500">{asset.vehicle_plate}</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-surface-600">—</span>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {asset.batch_code && asset.batch_id ? (
                        <Link
                          href={`/dashboard/logistica/${asset.batch_id}`}
                          className="text-blue-400 hover:text-blue-300 text-[10px] font-mono"
                        >
                          {asset.batch_code}
                        </Link>
                      ) : (
                        <span className="text-surface-600 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-center">
                      {recLabel !== '—' ? (
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded border border-surface-700 bg-surface-800 text-white">
                            {recLabel}
                          </span>
                          {f && <span className="text-[10px] text-sky-300">F: {f}</span>}
                          {c && <span className="text-[10px] text-amber-300">C: {c}</span>}
                          {hardwareSummary && (
                            <span className="text-[9px] text-surface-500 italic max-w-[120px]">
                              {hardwareSummary}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-surface-600 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {estadoBadges.map((b) => (
                          <span
                            key={b.key}
                            className={`px-1.5 py-0.5 text-[9px] font-bold rounded-md border ${b.className}`}
                          >
                            {b.label}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-2 py-2 text-center">
                      <button
                        type="button"
                        className="p-1.5 text-surface-400 hover:text-white hover:bg-surface-700 rounded-lg transition-colors"
                        title="Imprimir etiqueta"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <BodegaTablePagination
        sectionKey="activos"
        filteredCount={filteredAssets.length}
        pageFrom={pageFrom}
        pageTo={pageTo}
        pageSize={pageSize}
        onPageSizeChange={(size) => {
          if ((BODEGA_PAGE_SIZE_OPTIONS as readonly number[]).includes(size)) {
            setPageSize(size as BodegaPageSize)
          }
          setPage(1)
        }}
        safePage={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  )
}