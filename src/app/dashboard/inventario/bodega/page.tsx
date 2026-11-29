import { Package, ArrowLeft, Warehouse } from 'lucide-react'
import Link from 'next/link'
import {
  getWarehouseAssets,
  getWarehouses,
  getRepairWarehouseBoard,
  type WarehouseAsset,
  type RepairStageKey,
} from './actions'
import { isPurchasedAsset } from '@/lib/wipe/isPurchasedAsset'
import { formatBodegaDate } from '@/lib/formatBodegaDate'
import WarehouseAssetTable from './components/WarehouseAssetTable'
import BodegaFilterBar from './components/BodegaFilterBar'
import ExcelExportButton from './components/ExcelExportButton'
import RemarketingTabs, { type RemarketingTab } from './components/RemarketingTabs'
import RepairStageTabs from './components/RepairStageTabs'
import RepairWarehouseViewTabs, {
  type RepairWarehouseView,
} from './components/RepairWarehouseViewTabs'
import ProjectCostSummary from './components/ProjectCostSummary'
import {
  buildRemarketingProjectCostRows,
  countDistinctProjects,
} from '@/lib/inventario/remarketingProjectSummary'
import { resolveAssetHardwareSpecs } from '@/lib/inventario/resolveAssetHardwareSpecs'
import {
  WAREHOUSE_DISPLAY_ORDER,
  WAREHOUSE_LABELS,
  WAREHOUSE_PENDING_WIPE,
} from '@/lib/inventario/warehouseCodes'
import {
  assetMatchesSerialFilter,
  parseSerialFilterList,
  rowMatchesSerialFilter,
} from '@/lib/inventario/bodegaSerialSearch'

/** Cola de borrado: misma lógica que /dashboard/borrado (no exige bodega BOD-PWB). */
function isPendingWipeQueueAsset(asset: WarehouseAsset) {
  if (['sold', 'destroyed', 'scrapped'].includes(asset.status)) return false
  if (asset.status === 'wiped' || asset.wipe_status === 'wiped') return false
  return asset.status === 'received' || asset.status === 'wiping'
}

type WarehouseFilterParams = {
  grade?: string
  warehouse?: string
  search?: string
  /** Varias series (texto pegado o separado por comas) */
  serials?: string
  tab?: string
  /** BOD-REP: flujo por etapa vs inventario */
  view?: string
}

export const dynamic = 'force-dynamic'

type WorkshopClassifications = {
  rec?: string
  c?: string
  f?: string
  r2Applicability?: string
  dataSanitization?: string
}
type HardwareSpecs = {
  processor?: string
  processor_brand?: string
  processor_generation?: string
  processor_family?: string
  ram_capacity?: string
  ram_type?: string
  disk_capacity?: string
  disk_type?: string
  keyboard_type?: string
  keyboard_version?: string
  screen_size?: string
  bios_version?: string
}

type WarehouseAssetRow = WarehouseAsset & {
  inputClassifications: WorkshopClassifications
  outputClassifications: WorkshopClassifications
  hardwareSpecs: HardwareSpecs
  receptionNotes?: string
  formattedReceivedDate: string | null
  formattedTransferDate: string | null
}

type WarehouseSection = {
  key: string
  code: string | null
  name: string | null
  status?: string | null
  assets: WarehouseAssetRow[]
}

// Helper functions based on component usage
function getInputClassifications(asset: WarehouseAsset): WorkshopClassifications {
  const specs = asset.specifications as any

  let rec: string | undefined
  let f: string | undefined
  let c: string | undefined
  let r2Applicability: string | undefined
  let dataSanitization: string | undefined

  if (specs?.workshop_classifications) {
    const wc = specs.workshop_classifications
    rec = wc.rec && wc.rec !== '$undefined' ? wc.rec : undefined
    f = wc.f && wc.f !== '$undefined' ? wc.f : undefined
    c = wc.c && wc.c !== '$undefined' ? wc.c : undefined
    r2Applicability =
      wc.r2_applicability && wc.r2_applicability !== '$undefined'
        ? String(wc.r2_applicability)
        : undefined
    dataSanitization =
      wc.data_sanitization && wc.data_sanitization !== '$undefined'
        ? String(wc.data_sanitization)
        : undefined
  }

  if (!rec && specs?.rec) rec = specs.rec
  if (!f && specs?.f) f = specs.f
  if (!c && specs?.c) c = specs.c
  if (!r2Applicability && specs?.r2_applicability) r2Applicability = String(specs.r2_applicability)
  if (!dataSanitization && specs?.data_sanitization) dataSanitization = String(specs.data_sanitization)

  return { rec, f, c, r2Applicability, dataSanitization }
}

function getOutputClassifications(asset: WarehouseAsset): WorkshopClassifications {
  const specs = asset.specifications as any
  if (!specs) return {}

  // Clasificaciones de salida provienen de control de calidad (QC)
  // Se guardan con el sufijo _out en specifications
  const rec = specs.rec_classification_out && specs.rec_classification_out !== '$undefined'
    ? specs.rec_classification_out
    : undefined
  const c = specs.c_classification_out && specs.c_classification_out !== '$undefined'
    ? specs.c_classification_out
    : undefined
  const f = specs.f_classification_out && specs.f_classification_out !== '$undefined'
    ? specs.f_classification_out
    : undefined

  return { rec, f, c }
}

function getHardwareSpecs(asset: WarehouseAsset): HardwareSpecs {
  return resolveAssetHardwareSpecs(asset.specifications)
}

function getReceptionNotes(asset: WarehouseAsset): string | undefined {
  const specs = asset.specifications as any
  return specs?.reception_notes
}

export default async function BodegaPage({
  searchParams
}: {
  searchParams: WarehouseFilterParams
}) {
  const {
    grade: gradeFilter,
    warehouse: warehouseFilter,
    search: searchTerm,
    serials: serialsRaw,
    tab: tabParam,
    view: viewParam,
  } = searchParams
  const serialTokens = parseSerialFilterList(serialsRaw)
  const isRemarketing = warehouseFilter === 'BOD-REM'
  const isRepairWarehouse = warehouseFilter === 'BOD-REP'
  const isPendingWipeView = warehouseFilter === WAREHOUSE_PENDING_WIPE
  const remTab: RemarketingTab =
    tabParam === 'comprados'
      ? 'comprados'
      : tabParam === 'procesados'
        ? 'procesados'
        : tabParam === 'proyectos'
          ? 'proyectos'
          : 'venta'
  const repairTab: RepairStageKey =
    isRepairWarehouse &&
    (tabParam === 'reparacion' || tabParam === 'control_calidad' || tabParam === 'diagnostico')
      ? tabParam
      : 'diagnostico'
  const repairView: RepairWarehouseView =
    isRepairWarehouse && viewParam === 'inventario' ? 'inventario' : 'flujo'

  const [allAssets, warehouses, repairBoard] = await Promise.all([
    getWarehouseAssets(),
    getWarehouses(),
    isRepairWarehouse ? getRepairWarehouseBoard() : Promise.resolve(null),
  ])

  const gradeOptions = ['A', 'B', 'C', 'D', 'F']
  const gradeLabels: Record<string, string> = {
    A: 'Grado A',
    B: 'Grado B',
    C: 'Grado C',
    D: 'Grado D',
    F: 'Scrap'
  }

  const remAssets = isRemarketing
    ? allAssets.filter((a) => a.warehouse_code === 'BOD-REM')
    : []
  /** Disponibles para venta (todo lo que está en BOD-REM y aún no vendido) */
  const remForSaleCount = remAssets.length
  const remPurchasedCount = remAssets.filter((a) => isPurchasedAsset(a)).length
  /** Equipos que ya pasaron recepción/taller/QC (no lote de compra) */
  const remProcessedCount = remAssets.filter((a) => !isPurchasedAsset(a)).length
  const remProjectCount = countDistinctProjects(remAssets)

  const matchesTextSearch = (asset: WarehouseAsset) => {
    if (!searchTerm?.trim()) return true
    const searchLower = searchTerm.toLowerCase()
    return [
      asset.manufacturer,
      asset.model,
      asset.ticket_code,
      asset.batch_code,
      asset.batch_location,
      asset.order_code,
    ]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(searchLower))
  }

  const matchesWarehouseFilters = (asset: WarehouseAsset) =>
    assetMatchesSerialFilter(asset, serialTokens) && matchesTextSearch(asset)

  const filteredAssets = allAssets.filter((asset) => {
    if (gradeFilter && asset.condition_grade !== gradeFilter) {
      return false
    }
    if (isPendingWipeView) {
      if (!isPendingWipeQueueAsset(asset)) return false
    } else if (warehouseFilter && asset.warehouse_code !== warehouseFilter) {
      return false
    }
    if (isRemarketing) {
      if (remTab === 'proyectos') return false
      const purchased = isPurchasedAsset(asset)
      if (remTab === 'comprados' && !purchased) return false
      if (remTab === 'procesados' && purchased) return false
      // 'venta': muestra todos los disponibles en BOD-REM (comprados + procesados)
    }
    if (!matchesWarehouseFilters(asset)) return false
    return true
  })

  const projectTabAssets = isRemarketing
    ? remAssets.filter((asset) => {
        if (gradeFilter && asset.condition_grade !== gradeFilter) return false
        return matchesWarehouseFilters(asset)
      })
    : []

  const projectCostRows =
    isRemarketing && remTab === 'proyectos'
      ? buildRemarketingProjectCostRows(projectTabAssets)
      : []

  const enrichedAssets: WarehouseAssetRow[] = filteredAssets.map((asset) => {
    const inputClassifications = getInputClassifications(asset)
    const outputClassifications = getOutputClassifications(asset)
    const hardwareSpecs = getHardwareSpecs(asset)
    const receptionNotes = getReceptionNotes(asset)
    const receivedDate = asset.warehouse_received_at || asset.created_at
    const formattedReceivedDate = receivedDate ? formatBodegaDate(receivedDate) : null
    const formattedTransferDate = asset.last_transfer_date ? formatBodegaDate(asset.last_transfer_date) : null

    return {
      ...asset,
      inputClassifications,
      outputClassifications,
      hardwareSpecs,
      receptionNotes,
      formattedReceivedDate,
      formattedTransferDate
    }
  })

  const assetsByWarehouse = isPendingWipeView
    ? {
        [WAREHOUSE_PENDING_WIPE]: {
          code: WAREHOUSE_PENDING_WIPE,
          name: WAREHOUSE_LABELS[WAREHOUSE_PENDING_WIPE],
          assets: enrichedAssets,
        },
      }
    : enrichedAssets.reduce((acc, asset) => {
        const key = asset.warehouse_code || 'SIN_BODEGA'
        if (!acc[key]) {
          acc[key] = {
            code: asset.warehouse_code,
            name: asset.warehouse_name,
            assets: [] as WarehouseAssetRow[],
          }
        }
        acc[key].assets.push(asset)
        return acc
      }, {} as Record<string, { code: string | null; name: string | null; assets: WarehouseAssetRow[] }>)

  const warehouseOrder = WAREHOUSE_DISPLAY_ORDER
  const warehouseSections: WarehouseSection[] = Object.entries(assetsByWarehouse)
    .map(([key, warehouse]) => {
      const warehouseInfo = warehouses.find((w) => w.code === warehouse.code)
      return {
        key,
        code: warehouse.code,
        name: warehouse.name,
        status: warehouseInfo?.status || 'activa',
        assets: warehouse.assets,
      }
    })
    .sort((a, b) => {
      const ia = a.code ? warehouseOrder.indexOf(a.code) : 999
      const ib = b.code ? warehouseOrder.indexOf(b.code) : 999
      const oa = ia === -1 ? 500 : ia
      const ob = ib === -1 ? 500 : ib
      if (oa !== ob) return oa - ob
      return (a.code || '').localeCompare(b.code || '')
    })

  if (
    warehouseFilter &&
    !warehouseSections.some((section) => section.code === warehouseFilter)
  ) {
    const whMeta = warehouses.find((w) => w.code === warehouseFilter)
    warehouseSections.push({
      key: warehouseFilter,
      code: warehouseFilter,
      name: whMeta?.name || WAREHOUSE_LABELS[warehouseFilter] || warehouseFilter,
      status: whMeta?.status || 'activa',
      assets: [],
    })
  }

  const isGeneralInventory = !warehouseFilter

  const warehouseNameMap: Record<string, string> = { ...WAREHOUSE_LABELS }

  const warehouseSummary = warehouseSections.map((s) => ({
    code: s.code || 'SIN',
    name: s.name || warehouseNameMap[s.code || ''] || s.code || 'Sin bodega',
    count: s.assets.length,
  }))

  const repairRowsForTab =
    repairBoard?.rows.filter((row) => {
      if (row.stage !== repairTab) return false
      if (!rowMatchesSerialFilter(row.serial, serialTokens)) return false
      if (!searchTerm?.trim()) return true
      const q = searchTerm.toLowerCase()
      return [row.manufacturer, row.model, row.workOrderNumber]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    }) ?? []

  const headerWarehouse = warehouseFilter
    ? warehouses.find((warehouse) => warehouse.code === warehouseFilter)
    : undefined
  const warehouseLabel = isGeneralInventory
    ? 'Inventario General'
    : headerWarehouse?.name || (warehouseFilter && warehouseNameMap[warehouseFilter]) || 'Bodega'
  const warehouseCode = isGeneralInventory
    ? 'TODAS'
    : headerWarehouse?.code || warehouseFilter || 'BODEGA'

  const isFilterActive = Boolean(gradeFilter || searchTerm || serialTokens.length > 0)

  const excelParams = new URLSearchParams()
  if (gradeFilter) excelParams.set('grade', gradeFilter)
  if (warehouseFilter) excelParams.set('warehouse', warehouseFilter)
  if (searchTerm) excelParams.set('search', searchTerm)
  if (serialsRaw) excelParams.set('serials', serialsRaw)

  const excelHref = `/dashboard/inventario/bodega/api/excel${excelParams.toString() ? `?${excelParams.toString()}` : ''}`

  return (
    <div className="p-6 space-y-6 bg-white dark:bg-[#0b0f1a] min-h-screen min-w-0 max-w-full transition-colors duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-gray-100 dark:border-gray-800 pb-6">
        <div>
          <Link
            href="/dashboard/inventario"
            className="flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-white transition-colors mb-4 font-bold text-xs uppercase tracking-widest"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a Inventario
          </Link>
          <div className="flex items-center gap-5">
            <div className="p-4 bg-indigo-600 dark:bg-indigo-600 rounded-[2rem] shadow-lg shadow-indigo-500/20">
              <Warehouse className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">
                {warehouseLabel}
              </h1>
              <div className="flex items-center gap-3 mt-1.5">
                <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 text-[10px] font-black uppercase tracking-widest rounded-full border border-indigo-100 dark:border-indigo-500/20">
                  {warehouseCode}
                </span>
                <span className="text-gray-700 dark:text-gray-300 font-bold text-[11px] uppercase tracking-wider">
                  {isRepairWarehouse
                    ? `${repairBoard?.rows.length ?? 0} equipos en flujo de reparación`
                    : isRemarketing
                      ? `${remForSaleCount} disponibles para venta · ${remPurchasedCount} comprados · ${remProcessedCount} procesados`
                      : isPendingWipeView
                        ? `${filteredAssets.length} en cola de borrado (pueden estar en cualquier bodega)`
                        : isGeneralInventory
                          ? `${filteredAssets.length} equipos en todas las bodegas`
                          : `${filteredAssets.length} equipos en almacenamiento`}
                </span>
              </div>
            </div>
          </div>
        </div>
        <ExcelExportButton
          warehouses={warehouses}
          currentFilters={{
            grade: gradeFilter,
            search: searchTerm,
            serials: serialsRaw,
            warehouse: warehouseFilter
          }}
        />
      </div>

      <BodegaFilterBar
        gradeFilter={gradeFilter}
        warehouseFilter={warehouseFilter}
        searchTerm={searchTerm}
        serialsFilter={serialsRaw}
        isGeneralInventory={isGeneralInventory}
        isRemarketing={isRemarketing}
        isRepairWarehouse={isRepairWarehouse}
        remTab={remTab}
        repairTab={repairTab}
        repairView={repairView}
        warehouses={warehouses}
        gradeOptions={gradeOptions}
        gradeLabels={gradeLabels}
        isFilterActive={isFilterActive}
      />

      {isGeneralInventory && warehouseSummary.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
          {warehouseSummary.map((w) => (
            <Link
              key={w.code}
              href={`/dashboard/inventario/bodega?warehouse=${encodeURIComponent(w.code)}`}
              className="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#1a1f2e] px-3 py-2.5 hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors"
            >
              <p className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {w.code}
              </p>
              <p className="text-xs font-bold text-gray-700 dark:text-gray-300 truncate">{w.name}</p>
              <p className="text-lg font-black text-gray-900 dark:text-white tabular-nums">{w.count}</p>
            </Link>
          ))}
        </div>
      )}

      {isRemarketing && (
        <div className="space-y-4">
          <RemarketingTabs
            activeTab={remTab}
            forSaleCount={remForSaleCount}
            purchasedCount={remPurchasedCount}
            processedCount={remProcessedCount}
            projectCount={remProjectCount}
            search={searchTerm}
          />
          {remTab === 'proyectos' && (
            <ProjectCostSummary
              rows={projectCostRows}
              title="Total por Project · Bodega Remarketing"
            />
          )}
        </div>
      )}

      {isRepairWarehouse && repairBoard && (
        <div className="space-y-4">
          <RepairWarehouseViewTabs
            activeView={repairView}
            stageTab={repairTab}
            flowCount={repairRowsForTab.length}
            inventoryCount={filteredAssets.length}
            search={searchTerm}
            serials={serialsRaw}
          />
          {repairView === 'flujo' ? (
            <RepairStageTabs
              activeTab={repairTab}
              counts={repairBoard.counts}
              search={searchTerm}
              boardRows={repairRowsForTab}
            />
          ) : (
            <WarehouseAssetTable
              sections={warehouseSections}
              unified={isGeneralInventory}
            />
          )}
        </div>
      )}

      {!isRepairWarehouse && remTab !== 'proyectos' && (
        <WarehouseAssetTable sections={warehouseSections} unified={isGeneralInventory} />
      )}

      {isRemarketing &&
        (remTab === 'proyectos' ? projectCostRows.length === 0 : filteredAssets.length === 0) && (
        <div className="bg-gray-50 dark:bg-[#1a1f2e] border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-[3rem] p-20 text-center">
          <div className="w-24 h-24 bg-white dark:bg-[#0f1419] rounded-[2.5rem] flex items-center justify-center mx-auto mb-6 shadow-sm border border-gray-100 dark:border-gray-800">
            <Package className="w-12 h-12 text-gray-300 dark:text-gray-600" />
          </div>
          <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-2 tracking-tight uppercase">
            {remTab === 'comprados'
              ? 'Sin equipos comprados'
              : remTab === 'procesados'
                ? 'Sin equipos procesados'
                : remTab === 'proyectos'
                  ? 'Sin datos por proyecto'
                  : 'No hay equipos para venta'}
          </h3>
          <p className="text-gray-500 dark:text-gray-400 font-bold text-sm max-w-sm mx-auto leading-relaxed">
            {remTab === 'comprados'
              ? 'Registra un lote arriba (serie + costo c/u) para que aparezcan aquí en Remarketing.'
              : remTab === 'procesados'
                ? 'Aquí llegan equipos que ya pasaron recepción / taller / QC hacia Remarketing.'
                : remTab === 'proyectos'
                  ? 'Cuando haya equipos en Remarketing con Project # (o búsqueda activa), verás aquí el consolidado de costos.'
                  : 'Los equipos listos para vender (comprados o ya procesados) aparecerán en esta pestaña.'}
          </p>
        </div>
      )}
    </div>
  )
}