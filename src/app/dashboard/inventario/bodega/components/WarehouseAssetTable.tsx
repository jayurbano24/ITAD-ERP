'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Package,
  Printer,
  Warehouse,
  X,
  Truck,
  Trash2,
  AlertTriangle,
  Download,
  FileText,
  ShieldCheck,
  Settings,
  Check,
  LogOut,
  CheckSquare,
  CircleDollarSign,
  FileSpreadsheet,
  Wrench,
  Plus,
  ClipboardList,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Text } from '@/components/ui/Text'
import { FormLabel } from '@/components/ui/FormLabel'
import ProductLabelModal from './ProductLabelModal'
import BatchDetailModal from './BatchDetailModal'
import ExcelColumnFilter from './ExcelColumnFilter'
import MoveItemsModal from '@/components/MoveItemsModal'
import DestructionModal from '@/components/DestructionModal'
import DestructionDispatchModal from './DestructionDispatchModal'
import { ProjectBulkDiagnosisModal } from './ProjectBulkDiagnosisModal'
import WarehouseTableScrollArea from './WarehouseTableScrollArea'
import BodegaTablePagination from './BodegaTablePagination'
import {
  BODEGA_PAGE_SIZE_OPTIONS,
  DEFAULT_BODEGA_PAGE_SIZE,
  type BodegaPageSize,
} from '../lib/tablePagination'
import { useToast } from '@/context/ToastContext'
import {
  CLASSIFICATION_C_OPTIONS,
  CLASSIFICATION_F_OPTIONS,
} from '@/lib/classifications/workshopGrades'

type WorkshopClassifications = {
  rec?: string
  f?: string
  c?: string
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
  accessories?: any[]
}

const AVAILABLE_COLUMNS = [
  { id: 'serial', label: 'Serie / IMEI', fixed: true },
  { id: 'bodega', label: 'Bodega' },
  { id: 'module', label: 'Módulo / Estado' },
  { id: 'project', label: 'Project #' },
  { id: 'manufacturer', label: 'Marca' },
  { id: 'model', label: 'Modelo' },
  { id: 'condition', label: 'Condición' },
  { id: 'asset_type', label: 'Tipo' },
  { id: 'color', label: 'Color' },
  { id: 'qc_out', label: 'F / C' },
  { id: 'rec_in', label: 'R2 / Sanit.' },
  { id: 'specs', label: 'Especificaciones' },
  { id: 'location', label: 'Ubicación' },
  { id: 'cost', label: 'Costo compra' },
  { id: 'price', label: 'Precio base (venta)' },
  { id: 'wipe', label: 'Borrado' },
  { id: 'ticket', label: 'Ticket' },
  { id: 'batch', label: 'Lote (ORD)' },
  { id: 'received', label: 'Recibido' },
  { id: 'transfer', label: 'Traslado' },
  { id: 'status', label: 'Estatus' },
  { id: 'actions', label: 'Acciones', fixed: true }
]

function formatConditionLabel(grade: string | null | undefined): string {
  if (!grade) return ''
  if (grade === 'Scrap') return 'Grade D / Scrap'
  return grade
}

function conditionBadgeClass(grade: string | null | undefined): string {
  switch (grade) {
    case 'Grade A':
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
    case 'Grade B':
      return 'border-sky-500/40 bg-sky-500/15 text-sky-300'
    case 'Grade C':
      return 'border-amber-500/40 bg-amber-500/15 text-amber-300'
    case 'Scrap':
      return 'border-rose-500/40 bg-rose-500/15 text-rose-300'
    default:
      return 'border-gray-600 bg-gray-800/50 text-gray-400'
  }
}

function getAssetProjectNumber(asset: { specifications?: any | null }): string | null {
  const specs = asset.specifications
  if (!specs || typeof specs !== 'object') return null
  const raw =
    specs.project_number ??
    specs.source_order_number ??
    specs.project_hash ??
    specs.invoice_ref ??
    specs.Project ??
    null
  if (raw == null || String(raw).trim() === '') return null
  return String(raw).trim()
}

function TableColumnSelector({
  visibleColumns,
  onToggle,
  showBodegaOption = false,
}: {
  visibleColumns: Record<string, boolean>
  onToggle: (id: string) => void
  showBodegaOption?: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-lg transition-colors border border-white/10"
        title="Configurar columnas"
      >
        <Settings className="w-4 h-4" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#1a1f2e] rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 z-50 py-2 animate-in fade-in zoom-in-95 duration-200">
            <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-800 mb-2">
              <h3 className="text-xs font-black text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mostrar Columnas</h3>
            </div>
            <div className="max-h-[300px] overflow-y-auto px-2 space-y-0.5 custom-scrollbar">
              {AVAILABLE_COLUMNS.map((col) => {
                if (col.fixed) return null
                if ((col.id === 'bodega' || col.id === 'module') && !showBodegaOption) return null
                return (
                  <button
                    key={col.id}
                    onClick={() => onToggle(col.id)}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/50 rounded-lg transition-colors group"
                  >
                    <span>{col.label}</span>
                    <div className={cn(
                      "w-4 h-4 rounded border flex items-center justify-center transition-all",
                      visibleColumns[col.id]
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "border-gray-300 dark:border-gray-600 group-hover:border-indigo-400"
                    )}>
                      {visibleColumns[col.id] && <Check className="w-3 h-3" />}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

type WarehouseAssetRow = {
  id: string
  serial_number: string | null
  manufacturer: string | null
  model: string | null
  asset_type: string | null
  color: string | null
  status: string
  batch_id: string | null
  batch_code: string | null
  order_code?: string | null
  batch_location: string | null
  container_type: string | null
  ticket_code: string | null
  warehouse_code?: string | null
  warehouse_name?: string | null
  module_label?: string | null
  inputClassifications: WorkshopClassifications
  outputClassifications: WorkshopClassifications
  hardwareSpecs: HardwareSpecs
  receptionNotes?: string
  formattedReceivedDate: string | null
  formattedTransferDate: string | null
  sales_price: number | null
  cost_amount?: number | null
  condition_grade?: string | null
  box_number?: number | null
  wipe_status?: string | null
  wiped_at?: string | null
  specifications?: any | null
}

const EMPTY_FILTER_LABEL = '(Vacío)'

function opensEquipmentEditorOnSerial(
  warehouseCode: string | null | undefined,
  sectionCode: string | null | undefined
) {
  const code = warehouseCode || sectionCode
  return code === 'BOD-REC' || code === 'BOD-REM'
}

function displayFcClassifications(asset: WarehouseAssetRow): { f?: string; c?: string } {
  const f = asset.outputClassifications?.f || asset.inputClassifications?.f
  const c = asset.outputClassifications?.c || asset.inputClassifications?.c
  return { f, c }
}

function getColumnFilterValue(asset: WarehouseAssetRow, columnId: string): string {
  switch (columnId) {
    case 'serial':
      return asset.serial_number || EMPTY_FILTER_LABEL
    case 'bodega':
      return asset.warehouse_code || EMPTY_FILTER_LABEL
    case 'module':
      return asset.module_label || EMPTY_FILTER_LABEL
    case 'project':
      return getAssetProjectNumber(asset) || EMPTY_FILTER_LABEL
    case 'manufacturer':
      return asset.manufacturer || EMPTY_FILTER_LABEL
    case 'model':
      return asset.model || EMPTY_FILTER_LABEL
    case 'condition':
      return formatConditionLabel(asset.condition_grade) || EMPTY_FILTER_LABEL
    case 'asset_type':
      return asset.asset_type || EMPTY_FILTER_LABEL
    case 'color':
      return asset.color || EMPTY_FILTER_LABEL
    case 'rec_in': {
      const parts = [
        asset.inputClassifications?.r2Applicability,
        asset.inputClassifications?.dataSanitization,
      ].filter(Boolean)
      return parts.length > 0 ? parts.join(' / ') : EMPTY_FILTER_LABEL
    }
    case 'qc_out': {
      const { f, c } = displayFcClassifications(asset)
      const parts = [f, c].filter(Boolean)
      return parts.length > 0 ? parts.join(' / ') : EMPTY_FILTER_LABEL
    }
    case 'location':
      return asset.batch_location || EMPTY_FILTER_LABEL
    case 'ticket':
      return asset.ticket_code || EMPTY_FILTER_LABEL
    case 'batch':
      return asset.order_code || asset.batch_code || EMPTY_FILTER_LABEL
    case 'received':
      return asset.formattedReceivedDate || EMPTY_FILTER_LABEL
    case 'transfer':
      return asset.formattedTransferDate || EMPTY_FILTER_LABEL
    case 'status':
      return asset.status || EMPTY_FILTER_LABEL
    case 'wipe':
      return asset.wipe_status === 'wiped' || asset.wiped_at ? 'Borrado' : 'Falta'
    case 'price':
      return asset.sales_price != null ? String(asset.sales_price) : EMPTY_FILTER_LABEL
    case 'cost':
      return asset.cost_amount != null ? String(asset.cost_amount) : EMPTY_FILTER_LABEL
    default:
      return EMPTY_FILTER_LABEL
  }
}

function collectColumnOptions(assets: WarehouseAssetRow[], columnId: string): string[] {
  const values = new Set<string>()
  for (const asset of assets) {
    values.add(getColumnFilterValue(asset, columnId))
  }
  return Array.from(values)
}

function assetMatchesFilters(
  asset: WarehouseAssetRow,
  filters: Record<string, Set<string> | null>
): boolean {
  for (const [columnId, selected] of Object.entries(filters)) {
    if (!selected) continue
    if (!selected.has(getColumnFilterValue(asset, columnId))) return false
  }
  return true
}

const COLOR_OPTIONS = ['Negro', 'Gris', 'Plateado', 'Blanco', 'Azul']
const R2_APPLICABILITY_OPTIONS = [
  { value: 'C', label: 'C — R2 Controlled Streams' },
  { value: 'U', label: 'U — Unrestricted Streams' },
]
const DATA_SANITIZATION_OPTIONS = [
  { value: 'D1', label: 'D1 — Pre-Sanitization' },
  { value: 'D2', label: 'D2 — Non-Data' },
]

const RAM_CAPACITY_OPTIONS = ['4GB', '8GB', '16GB', '32GB', '64GB', '128GB']
const RAM_TYPE_OPTIONS = ['DDR3', 'DDR4', 'DDR5', 'LPDDR4', 'LPDDR5']
const DISK_CAPACITY_OPTIONS = ['128GB', '256GB', '512GB', '1024GB', '1TB', '2TB', '4TB']
const DISK_TYPE_OPTIONS = ['HDD', 'SSD', 'NVMe', 'eMMC', 'Hybrid']
const SCREEN_SIZE_OPTIONS = [
  '10.5"',
  '11.6"',
  '12"',
  '13.3"',
  '14"',
  '15.6"',
  '16"',
  '17.3"',
  '21.5"',
  '23.8"',
  '27"',
  '32"',
  'Otra',
]
const KEYBOARD_TYPE_OPTIONS = ['US', 'UK', 'ES', 'LATAM', 'ISO', 'Otro']
const KEYBOARD_VERSION_OPTIONS = ['Normal', 'Retroiluminado', 'Mecánico', 'Backlit']
const PRODUCT_TYPE_OPTIONS = ['Laptop', 'Desktop', 'Servidor']
const PROCESSOR_BRAND_OPTIONS = ['Intel', 'AMD', 'Apple', 'Otro']

const PROCESSOR_GENERATION_INTEL = [
  '1ª Gen',
  '2ª Gen',
  '3ª Gen',
  '4ª Gen',
  '5ª Gen',
  '6ª Gen',
  '7ª Gen',
  '8ª Gen',
  '9ª Gen',
  '10ª Gen',
  '11ª Gen',
  '12ª Gen',
  '13ª Gen',
  '14ª Gen',
  'Core Ultra Serie 1',
  'Core Ultra Serie 2',
  'Core Ultra Serie 3',
]
const PROCESSOR_GENERATION_AMD = [
  'AMD FX',
  'Ryzen 1000',
  'Ryzen 2000',
  'Ryzen 3000',
  'Ryzen 4000',
  'Ryzen 5000',
  'Ryzen 6000',
  'Ryzen 7000',
  'Ryzen 8000',
  'Ryzen 9000',
  'Ryzen AI 300',
  'Ryzen AI 400',
]
const PROCESSOR_FAMILY_INTEL = [
  'Core i3',
  'Core i5',
  'Core i7',
  'Core i9',
  'Core Ultra',
  'Pentium',
  'Celeron',
  'Xeon',
]
const PROCESSOR_FAMILY_AMD = [
  'AMD FX',
  'Ryzen 3',
  'Ryzen 5',
  'Ryzen 7',
  'Ryzen 9',
  'Ryzen AI',
  'EPYC',
  'Athlon',
]
const PROCESSOR_FAMILY_APPLE = ['Apple M', 'Apple Silicon']
const PROCESSOR_GENERATION_APPLE = ['Apple M1', 'Apple M2', 'Apple M3', 'Apple M4']
const PLATFORM_GENERATION_OPTIONS = ['PC Gen 1', 'PC Gen 2', 'PC Gen 3', 'PC Gen 4', 'PC Gen 5', 'PC Gen 6+']
const PROCESSOR_GENERATION_OPTIONS = [
  ...PROCESSOR_GENERATION_INTEL,
  ...PROCESSOR_GENERATION_AMD,
  ...PROCESSOR_GENERATION_APPLE,
  ...PLATFORM_GENERATION_OPTIONS,
]

type ProcessorCatalogRow = {
  id: string
  name: string
  brand?: string | null
  generation?: string | null
  family?: string | null
}

function intelGenLabel(genPrefix: number): string {
  if (genPrefix >= 14) return '14ª Gen'
  if (genPrefix >= 1 && genPrefix <= 13) return `${genPrefix}ª Gen`
  return ''
}

function inferProcessorFamily(processor: string, brand: string): string {
  const p = processor.toUpperCase()
  if (!p.trim()) return ''

  if (p.includes('CORE ULTRA') || p.includes('ULTRA 5') || p.includes('ULTRA 7') || p.includes('ULTRA 9')) {
    return 'Core Ultra'
  }
  if (/\bI9[\s-]/.test(p) || p.includes('CORE I9')) return 'Core i9'
  if (/\bI7[\s-]/.test(p) || p.includes('CORE I7')) return 'Core i7'
  if (/\bI5[\s-]/.test(p) || p.includes('CORE I5')) return 'Core i5'
  if (/\bI3[\s-]/.test(p) || p.includes('CORE I3')) return 'Core i3'
  if (p.includes('CELERON')) return 'Celeron'
  if (p.includes('PENTIUM')) return 'Pentium'
  if (p.includes('XEON')) return 'Xeon'

  if (p.includes('RYZEN AI')) return 'Ryzen AI'
  if (p.includes('RYZEN 9') || /RYZEN\s*9\b/i.test(processor)) return 'Ryzen 9'
  if (p.includes('RYZEN 7') || /RYZEN\s*7\b/i.test(processor)) return 'Ryzen 7'
  if (p.includes('RYZEN 5') || /RYZEN\s*5\b/i.test(processor)) return 'Ryzen 5'
  if (p.includes('RYZEN 3') || /RYZEN\s*3\b/i.test(processor)) return 'Ryzen 3'
  if (p.includes('AMD FX') || /\bFX[\s-]/.test(p)) return 'AMD FX'
  if (p.includes('EPYC')) return 'EPYC'
  if (p.includes('ATHLON')) return 'Athlon'

  if (brand === 'Apple' || p.includes('APPLE') || p.includes(' M1') || p.includes(' M2')) {
    return 'Apple M'
  }

  return ''
}

function inferProcessorGeneration(processor: string, brand: string): string {
  const p = processor.toUpperCase()
  if (!p.trim()) return ''

  if (p.includes('ULTRA')) {
    if (p.includes('SERIE 3') || p.includes('SERIES 3')) return 'Core Ultra Serie 3'
    if (p.includes('SERIE 2') || p.includes('SERIES 2')) return 'Core Ultra Serie 2'
    return 'Core Ultra Serie 1'
  }

  const intelSku = p.match(/I[3579][\s-]*(\d{4,5})/i) || p.match(/[\s-](\d{4,5})(?:[A-Z]{0,3})?(?:\s|$)/i)
  if (intelSku) {
    const digits = intelSku[1]
    const genPrefix = parseInt(digits.slice(0, 2), 10)
    const label = intelGenLabel(genPrefix)
    if (label) return label
  }

  if (p.includes('AMD FX') || /\bFX[\s-]/.test(p)) return 'AMD FX'

  const ryzen = p.match(/RYZEN\s*(?:AI\s*)?[35779]?\s*(\d{3,4})/i)
  if (ryzen) {
    const raw = ryzen[1]
    if (p.includes('RYZEN AI')) {
      if (raw.startsWith('4') || parseInt(raw, 10) >= 400) return 'Ryzen AI 400'
      return 'Ryzen AI 300'
    }
    const series = raw.charAt(0)
    const map: Record<string, string> = {
      '1': 'Ryzen 1000',
      '2': 'Ryzen 2000',
      '3': 'Ryzen 3000',
      '4': 'Ryzen 4000',
      '5': 'Ryzen 5000',
      '6': 'Ryzen 6000',
      '7': 'Ryzen 7000',
      '8': 'Ryzen 8000',
      '9': 'Ryzen 9000',
    }
    return map[series] || ''
  }

  if (brand === 'Apple' || p.includes('APPLE')) {
    if (p.includes('M4')) return 'Apple M4'
    if (p.includes('M3')) return 'Apple M3'
    if (p.includes('M2')) return 'Apple M2'
    if (p.includes('M1')) return 'Apple M1'
  }

  const pcGen = p.match(/\(GEN\s*(\d+)\)/i) || p.match(/\bGEN\s*(\d+)\b/i)
  if (pcGen) {
    const n = parseInt(pcGen[1], 10)
    if (n >= 6) return 'PC Gen 6+'
    return `PC Gen ${n}`
  }

  return ''
}

function inferProcessorBrand(processor: string): string {
  const p = processor.toUpperCase()
  if (!p.trim()) return ''
  if (
    p.includes('RYZEN') ||
    p.includes('ATHLON') ||
    p.includes('EPYC') ||
    p.includes('THREADRIPPER') ||
    p.includes(' AMD ')
  ) {
    return 'AMD'
  }
  if (p.startsWith('AMD ') || p.includes('AMD RYZEN')) return 'AMD'
  if (
    p.includes('CORE I') ||
    p.includes('CELERON') ||
    p.includes('PENTIUM') ||
    p.includes('XEON') ||
    p.includes('INTEL')
  ) {
    return 'Intel'
  }
  if (p.includes('APPLE') || p.includes(' M1') || p.includes(' M2') || p.includes(' M3')) return 'Apple'
  return ''
}

function processorMatchesBrand(name: string, brand: string, catalogBrand?: string | null): boolean {
  if (!brand) return true
  const stored = (catalogBrand || '').trim()
  if (stored) return stored.toLowerCase() === brand.toLowerCase()
  const inferred = inferProcessorBrand(name)
  if (inferred) return inferred === brand
  return brand === 'Otro'
}

function selectWithCustomOptions(
  value: string,
  options: string[],
  emptyLabel: string,
  onChange: (v: string) => void,
  className: string
) {
  const extra = value && !options.includes(value)
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={className}>
      <option value="">{emptyLabel}</option>
      {extra ? <option value={value}>{value}</option> : null}
      {options.map((opt) => (
        <option key={opt} value={opt}>
          {opt}
        </option>
      ))}
    </select>
  )
}

type WarehouseSection = {
  key: string
  name: string | null
  code: string | null
  status?: string | null
  assets: WarehouseAssetRow[]
}

type AssetWorkOrder = {
  id: string
  workOrderNumber: string
  status: string | null
  diagnosis: string | null
  resolution: string | null
  failureType: string | null
  failureCategory: string | null
  recClassification: string | null
  qcPassed: boolean | null
  qcNotes: string | null
  qcPerformedAt: string | null
  startedAt: string | null
  completedAt: string | null
  updatedAt: string | null
  technicianName: string | null
  mmiTestOut: Record<string, boolean> | null
}

type AssetHistoryEntry = {
  id: string
  fecha: string
  estado: string | null
  bodega: string
  accion: string
  modulo: string
  comentario: string
  diagnostico?: string
  reparacion?: string
  tecnico?: string
}

type AssetHistoryPayload = {
  assetId: string
  serial: string
  workOrder: AssetWorkOrder | null
  history?: AssetHistoryEntry[]
}

const QC_TESTS = [
  { id: 'display', label: 'Pantalla/Display' },
  { id: 'touch', label: 'Touch/Táctil' },
  { id: 'camera_front', label: 'Cámara Frontal' },
  { id: 'camera_back', label: 'Cámara Trasera' },
  { id: 'speaker', label: 'Altavoz' },
  { id: 'microphone', label: 'Micrófono' },
  { id: 'wifi', label: 'WiFi' },
  { id: 'bluetooth', label: 'Bluetooth' },
  { id: 'battery', label: 'Batería' },
  { id: 'charging', label: 'Carga' },
  { id: 'gps', label: 'GPS' },
  { id: 'buttons', label: 'Botones físicos' }
]

type WarehouseAssetTableProps = {
  sections: WarehouseSection[]
  /** Una sola tabla con todos los activos + columna Bodega (Inventario General) */
  unified?: boolean
}

const getQCStatusLabel = (value: boolean | null | undefined) => {
  if (value === true) return 'Pasó'
  if (value === false) return 'Falló'
  return 'Pendiente'
}

const getQCStatusClass = (value: boolean | null | undefined) => {
  if (value === true) return 'text-emerald-400'
  if (value === false) return 'text-red-400'
  return 'text-surface-500'
}

const formatTimestamp = (value?: string | null) => {
  if (!value) return null
  const date = new Date(value)
  return date.toLocaleString('es-GT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export default function WarehouseAssetTable({ sections, unified = false }: WarehouseAssetTableProps) {
  // Column Visibility
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    AVAILABLE_COLUMNS.forEach(col => {
      // Compactar fila: ocultar caja y specs por defecto
      // Bodega + módulo: visibles en Inventario General
      if (col.id === 'bodega' || col.id === 'module') {
        initial[col.id] = unified
        return
      }
      initial[col.id] = col.id !== 'box' && col.id !== 'specs'
    });
    return initial;
  });

  const [pageSize, setPageSize] = useState<BodegaPageSize>(DEFAULT_BODEGA_PAGE_SIZE)
  const [sectionPages, setSectionPages] = useState<Record<string, number>>({})

  const setSectionPage = useCallback((sectionKey: string, page: number) => {
    setSectionPages((prev) => ({ ...prev, [sectionKey]: page }))
  }, [])

  const displaySections: WarehouseSection[] = unified
    ? [
        {
          key: 'ALL',
          code: 'TODAS',
          name: 'Inventario General',
          status: 'activa',
          assets: sections.flatMap((s) => s.assets),
        },
      ]
    : sections

  const showBodegaColumn = unified && visibleColumns.bodega !== false
  const showModuleColumn = unified && visibleColumns.module !== false
  const [editingReception, setEditingReception] = useState<WarehouseAssetRow | null>(null)
  const [editColor, setEditColor] = useState('')
  const [editR2Applicability, setEditR2Applicability] = useState('')
  const [editDataSanitization, setEditDataSanitization] = useState('')
  const [editClassificationF, setEditClassificationF] = useState('')
  const [editClassificationC, setEditClassificationC] = useState('')
  const [editAssetType, setEditAssetType] = useState('')
  const [editProcessorBrand, setEditProcessorBrand] = useState('')
  const [editProcessorFamily, setEditProcessorFamily] = useState('')
  const [editProcessorGeneration, setEditProcessorGeneration] = useState('')
  const [editProcessor, setEditProcessor] = useState('')
  const [processorCatalog, setProcessorCatalog] = useState<ProcessorCatalogRow[]>([])
  const [newProcessorDraft, setNewProcessorDraft] = useState('')
  const [addingProcessor, setAddingProcessor] = useState(false)
  const [editRamCapacity, setEditRamCapacity] = useState('')
  const [editRamType, setEditRamType] = useState('')
  const [editDiskCapacity, setEditDiskCapacity] = useState('')
  const [editDiskType, setEditDiskType] = useState('')
  const [editScreenSize, setEditScreenSize] = useState('')
  const [editKeyboardType, setEditKeyboardType] = useState('')
  const [editKeyboardVersion, setEditKeyboardVersion] = useState('')
  const [editReceptionNotes, setEditReceptionNotes] = useState('')
  const [savingReception, setSavingReception] = useState(false)
  const [bulkCharacteristicsOpen, setBulkCharacteristicsOpen] = useState(false)
  const [savingBulkCharacteristics, setSavingBulkCharacteristics] = useState(false)

  const handleToggleColumn = useCallback((id: string) => {
    setVisibleColumns(prev => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const { toast } = useToast()

  const processorNameOptions = useMemo(() => {
    const names = processorCatalog
      .filter((p) => processorMatchesBrand(p.name, editProcessorBrand, p.brand))
      .map((p) => p.name)
    return Array.from(new Set(names)).sort((a, b) => a.localeCompare(b, 'es'))
  }, [processorCatalog, editProcessorBrand])

  const processorFamilyOptions = useMemo(() => {
    if (editProcessorBrand === 'Intel') return [...PROCESSOR_FAMILY_INTEL]
    if (editProcessorBrand === 'AMD') return [...PROCESSOR_FAMILY_AMD]
    if (editProcessorBrand === 'Apple') return [...PROCESSOR_FAMILY_APPLE]
    return [...PROCESSOR_FAMILY_INTEL, ...PROCESSOR_FAMILY_AMD, ...PROCESSOR_FAMILY_APPLE]
  }, [editProcessorBrand])

  const processorGenerationOptions = useMemo(() => {
    if (editProcessorBrand === 'Intel') {
      return [...PROCESSOR_GENERATION_INTEL, ...PLATFORM_GENERATION_OPTIONS]
    }
    if (editProcessorBrand === 'AMD') {
      return [...PROCESSOR_GENERATION_AMD, ...PLATFORM_GENERATION_OPTIONS]
    }
    if (editProcessorBrand === 'Apple') {
      return [...PROCESSOR_GENERATION_APPLE, ...PLATFORM_GENERATION_OPTIONS]
    }
    return PROCESSOR_GENERATION_OPTIONS
  }, [editProcessorBrand])

  const handleProcessorChange = useCallback(
    (name: string) => {
      setEditProcessor(name)
      const row = processorCatalog.find((p) => p.name === name)
      if (row?.family) setEditProcessorFamily(row.family)
      else {
        const fam = inferProcessorFamily(name, editProcessorBrand)
        if (fam) setEditProcessorFamily(fam)
      }
      if (row?.generation) {
        setEditProcessorGeneration(row.generation)
        return
      }
      const inferred = inferProcessorGeneration(name, editProcessorBrand)
      if (inferred) setEditProcessorGeneration(inferred)
    },
    [processorCatalog, editProcessorBrand]
  )

  const resetCharacteristicsForm = useCallback(() => {
    setEditColor('')
    setEditR2Applicability('')
    setEditDataSanitization('')
    setEditClassificationF('')
    setEditClassificationC('')
    setEditAssetType('')
    setEditProcessorBrand('')
    setEditProcessorFamily('')
    setEditProcessorGeneration('')
    setEditProcessor('')
    setNewProcessorDraft('')
    setProcessorCatalog([])
    setEditRamCapacity('')
    setEditRamType('')
    setEditDiskCapacity('')
    setEditDiskType('')
    setEditScreenSize('')
    setEditKeyboardType('')
    setEditKeyboardVersion('')
    setEditReceptionNotes('')
  }, [])

  useEffect(() => {
    if (!editingReception && !bulkCharacteristicsOpen) {
      setProcessorCatalog([])
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/maestros?tipo=procesador')
        const data = (await res.json()) as {
          items?: {
            id: string
            name: string
            brand?: string | null
            generation?: string | null
            model?: string | null
          }[]
        }
        if (!cancelled && data.items) {
          setProcessorCatalog(
            data.items.map((i) => ({
              id: i.id,
              name: i.name,
              brand: i.brand ?? null,
              generation: i.generation ?? null,
              family: i.model ?? null,
            }))
          )
        }
      } catch {
        if (!cancelled) setProcessorCatalog([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [editingReception, bulkCharacteristicsOpen])

  const [selectedAsset, setSelectedAsset] = useState<WarehouseAssetRow | null>(null)
  const [isRemovingAsset, setIsRemovingAsset] = useState<string | null>(null)
  const [historyCache, setHistoryCache] = useState<Record<string, AssetHistoryPayload>>({})
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [auditHistory, setAuditHistory] = useState<any[]>([])
  const [auditHistoryLoading, setAuditHistoryLoading] = useState(false)
  const [editingLocation, setEditingLocation] = useState<{ assetId: string; currentLocation: string | null } | null>(null)
  const [newLocation, setNewLocation] = useState('')
  const [savingLocation, setSavingLocation] = useState(false)
  const [editingPrice, setEditingPrice] = useState<{
    assetId: string
    currentPrice: number | null
    field: 'cost_amount' | 'sales_price'
  } | null>(null)
  const [newPrice, setNewPrice] = useState('')
  const [savingPrice, setSavingPrice] = useState(false)
  const [labelAsset, setLabelAsset] = useState<WarehouseAssetRow | null>(null)
  const [batchDetail, setBatchDetail] = useState<{ id: string; code: string | null } | null>(null)
  const [editingBatchPrice, setEditingBatchPrice] = useState<{ batchId: string; batchCode: string; warehouseCode: string } | null>(null)
  const [newBatchPrice, setNewBatchPrice] = useState('')
  const [batchPriceKind, setBatchPriceKind] = useState<'cost' | 'sale'>('cost')
  const [savingBatchPrice, setSavingBatchPrice] = useState(false)
  const [purchasePasteOpen, setPurchasePasteOpen] = useState(false)
  const [purchasePasteText, setPurchasePasteText] = useState('')
  const [savingPurchasePaste, setSavingPurchasePaste] = useState(false)
  const [selectedSalesPriceOpen, setSelectedSalesPriceOpen] = useState(false)
  const [selectedSalesPrice, setSelectedSalesPrice] = useState('')
  const [savingSelectedSalesPrice, setSavingSelectedSalesPrice] = useState(false)
  const [sendingToRepair, setSendingToRepair] = useState(false)
  const [exportingSelectedExcel, setExportingSelectedExcel] = useState(false)
  const [exportingSectionKey, setExportingSectionKey] = useState<string | null>(null)

  // Selection & Modals
  const [selectedAssetIds, setSelectedAssetIds] = useState<Set<string>>(new Set())
  const [moveModalOpen, setMoveModalOpen] = useState(false)
  const [projectBulkSection, setProjectBulkSection] = useState<WarehouseSection | null>(null)
  const [destructionModalOpen, setDestructionModalOpen] = useState(false)
  const [destructionDispatchModalOpen, setDestructionDispatchModalOpen] = useState(false)
  const [isSelectionMode, setIsSelectionMode] = useState(false)
  const [columnFilters, setColumnFilters] = useState<Record<string, Set<string> | null>>({})
  const [sortState, setSortState] = useState<{ columnId: string; dir: 'asc' | 'desc' } | null>({
    columnId: 'serial',
    dir: 'asc',
  })

  const setColumnFilter = useCallback((columnId: string, next: Set<string> | null) => {
    setColumnFilters((prev) => {
      const copy = { ...prev }
      if (next === null) delete copy[columnId]
      else copy[columnId] = next
      return copy
    })
  }, [])

  const setColumnSort = useCallback((columnId: string, dir: 'asc' | 'desc') => {
    setSortState({ columnId, dir })
  }, [])

  const clearAllColumnFilters = useCallback(() => setColumnFilters({}), [])

  const sectionPaginationKey = useMemo(
    () =>
      displaySections
        .map((s) => `${s.key}:${s.assets.length}`)
        .join('|'),
    [displaySections]
  )

  useEffect(() => {
    setSectionPages({})
  }, [pageSize, columnFilters, sortState, sectionPaginationKey])

  const activeFilterCount = useMemo(
    () => Object.values(columnFilters).filter((v) => v !== null && v !== undefined).length,
    [columnFilters]
  )

  // Detect current warehouse context from sections
  // If all sections are BOD-DES, we enable destruction features
  const isDestructionContext = sections.every(s => s.code === 'BOD-DES')

  const toggleSelection = useCallback((id: string) => {
    setSelectedAssetIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const toggleSelectAll = useCallback((assets: WarehouseAssetRow[], checked: boolean) => {
    setSelectedAssetIds(prev => {
      const next = new Set(prev)
      assets.forEach(a => {
        if (a.status === 'destroyed') return
        if (checked) next.add(a.id)
        else next.delete(a.id)
      })
      return next
    })
  }, [])

  const handleToggleSelectionMode = () => {
    if (isSelectionMode) {
      setIsSelectionMode(false)
      setSelectedAssetIds(new Set())
      setSelectedSalesPriceOpen(false)
      setSelectedSalesPrice('')
      setBulkCharacteristicsOpen(false)
    } else {
      setIsSelectionMode(true)
    }
  }

  const openSelectedSalesPriceEditor = useCallback(() => {
    if (selectedAssetIds.size === 0) {
      toast.warning('Sin selección', 'Selecciona al menos un equipo')
      return
    }
    setSelectedSalesPrice('')
    setSelectedSalesPriceOpen(true)
  }, [selectedAssetIds.size, toast])

  const closeSelectedSalesPriceEditor = useCallback(() => {
    setSelectedSalesPriceOpen(false)
    setSelectedSalesPrice('')
  }, [])

  const saveSelectedSalesPrice = useCallback(async () => {
    const price = parseFloat(selectedSalesPrice)
    if (isNaN(price) || price < 0) {
      toast.warning('Precio inválido', 'Ingresa un monto válido (≥ 0)')
      return
    }
    const ids = Array.from(selectedAssetIds)
    if (ids.length === 0) {
      toast.warning('Sin selección', 'Selecciona al menos un equipo')
      return
    }

    setSavingSelectedSalesPrice(true)
    try {
      const response = await fetch('/api/inventario/bodega/set-selected-sales-price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetIds: ids, salesPrice: price }),
      })
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.error || 'Error al actualizar precio de venta')
      }
      toast.success(
        'Precio de venta actualizado',
        `Q${price.toFixed(2)} aplicado a ${result.updated ?? ids.length} equipos`
      )
      closeSelectedSalesPriceEditor()
      setSelectedAssetIds(new Set())
      setIsSelectionMode(false)
      window.location.reload()
    } catch (error) {
      toast.error('Error', error instanceof Error ? error.message : 'Error al guardar')
    } finally {
      setSavingSelectedSalesPrice(false)
    }
  }, [selectedSalesPrice, selectedAssetIds, closeSelectedSalesPriceEditor, toast])

  const exportSectionExcel = useCallback(
    async (sectionKey: string, sectionCode: string | null, assets: WarehouseAssetRow[]) => {
      if (assets.length === 0) {
        toast.warning('Sin datos', 'No hay equipos para exportar en esta vista')
        return
      }
      setExportingSectionKey(sectionKey)
      try {
        const XLSX = await import('xlsx')
        const rows = assets.map((asset) => {
          const hw = asset.hardwareSpecs || {}
          const fc = displayFcClassifications(asset)
          const inCls = asset.inputClassifications || {}
          return {
            Bodega: asset.warehouse_code || sectionCode || '',
            'Serie / IMEI': asset.serial_number || '',
            'Project #': getAssetProjectNumber(asset) || '',
            Marca: asset.manufacturer || '',
            Modelo: asset.model || '',
            Condición: formatConditionLabel(asset.condition_grade) || '',
            Tipo: asset.asset_type || '',
            Color: asset.color || '',
            'F (funcional)': fc.f || '',
            'C (cosmética)': fc.c || '',
            R2: inCls.r2Applicability || '',
            Sanitización: inCls.dataSanitization || '',
            'CPU marca': hw.processor_brand || '',
            'CPU familia': hw.processor_family || '',
            'CPU generación': hw.processor_generation || '',
            Procesador: hw.processor || '',
            'RAM capacidad': hw.ram_capacity || '',
            'RAM tipo': hw.ram_type || '',
            'Disco capacidad': hw.disk_capacity || '',
            'Disco tipo': hw.disk_type || '',
            Pantalla: hw.screen_size || '',
            Teclado: hw.keyboard_type || '',
            'Teclado versión': hw.keyboard_version || '',
            Notas: asset.receptionNotes || '',
            Ubicación: asset.batch_location || '',
            'Costo (Q)': asset.cost_amount != null ? Number(asset.cost_amount).toFixed(2) : '',
            'P. base (Q)': asset.sales_price != null ? Number(asset.sales_price).toFixed(2) : '',
            Lote: asset.order_code || asset.batch_code || '',
            Ticket: asset.ticket_code || '',
            Recibido: asset.formattedReceivedDate || '',
            Traslado: asset.formattedTransferDate || '',
            Borrado:
              asset.wipe_status === 'success' || asset.status === 'wiped'
                ? 'Sí'
                : asset.wipe_status || '',
          }
        })
        const worksheet = XLSX.utils.json_to_sheet(rows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventario')
        const stamp = new Date().toISOString().slice(0, 10)
        const slug =
          sectionCode && sectionCode !== 'TODAS'
            ? sectionCode.toLowerCase()
            : 'inventario-general'
        XLSX.writeFile(workbook, `export-${slug}-${stamp}.xlsx`)
        toast.success(
          'Exportado',
          `${assets.length} equipo${assets.length === 1 ? '' : 's'} en Excel`
        )
      } catch (error) {
        toast.error('Error', error instanceof Error ? error.message : 'No se pudo exportar')
      } finally {
        setExportingSectionKey(null)
      }
    },
    [toast]
  )

  const downloadSelectedExcel = useCallback(
    async (
      assets: WarehouseAssetRow[],
      workOrders?: Array<{ assetId: string; serial: string | null; workOrderNumber: string }>
    ) => {
      if (assets.length === 0) {
        toast.warning('Sin selección', 'Selecciona al menos un equipo')
        return
      }
      setExportingSelectedExcel(true)
      try {
        const XLSX = await import('xlsx')
        const woByAsset = new Map((workOrders || []).map((w) => [w.assetId, w.workOrderNumber]))
        const rows = assets.map((asset) => ({
          Serie: asset.serial_number || '',
          'Project #': getAssetProjectNumber(asset) || '',
          Marca: asset.manufacturer || '',
          Modelo: asset.model || '',
          Condición: formatConditionLabel(asset.condition_grade) || '',
          Tipo: asset.asset_type || '',
          Ubicación: asset.warehouse_code || '',
          'Costo (Q)': asset.cost_amount != null ? Number(asset.cost_amount).toFixed(2) : '',
          'P. Base (Q)': asset.sales_price != null ? Number(asset.sales_price).toFixed(2) : '',
          Lote: asset.order_code || asset.batch_code || '',
          Ticket: asset.ticket_code || '',
          Recibido: asset.formattedReceivedDate || '',
          OS: woByAsset.get(asset.id) || '',
          Destino: 'Por Reparación (BOD-REP)',
        }))
        const worksheet = XLSX.utils.json_to_sheet(rows)
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Seleccion')
        const stamp = new Date().toISOString().slice(0, 10)
        XLSX.writeFile(workbook, `reporte-seleccion-bodega-${stamp}.xlsx`)
        toast.success('Excel generado', `${assets.length} equipos exportados`)
      } catch (error) {
        toast.error('Error', error instanceof Error ? error.message : 'No se pudo generar el Excel')
      } finally {
        setExportingSelectedExcel(false)
      }
    },
    [toast]
  )

  const sendSelectedToRepair = useCallback(async () => {
    const assets = sections
      .flatMap((s) => s.assets)
      .filter((a) => selectedAssetIds.has(a.id))
    if (assets.length === 0) {
      toast.warning('Sin selección', 'Selecciona al menos un equipo')
      return
    }

    const confirmed = window.confirm(
      `¿Enviar ${assets.length} equipos a Por Reparación?\n\nSe crearán órdenes de servicio abiertas para Diagnóstico y se descargará el reporte Excel.`
    )
    if (!confirmed) return

    setSendingToRepair(true)
    try {
      const response = await fetch('/api/inventario/bodega/send-to-repair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetIds: assets.map((a) => a.id) }),
      })
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.error || 'Error al enviar a Por Reparación')
      }

      await downloadSelectedExcel(assets, result.workOrders)

      toast.success(
        'Enviado a Por Reparación',
        `${result.moved ?? assets.length} movidos · ${result.created ?? 0} OS nuevas${
          result.skipped ? ` · ${result.skipped} ya tenían OS` : ''
        }`
      )
      setSelectedAssetIds(new Set())
      setIsSelectionMode(false)
      window.location.reload()
    } catch (error) {
      toast.error('Error', error instanceof Error ? error.message : 'Error al enviar')
    } finally {
      setSendingToRepair(false)
    }
  }, [sections, selectedAssetIds, downloadSelectedExcel, toast])

  const openReceptionEditor = useCallback((asset: WarehouseAssetRow) => {
    setBulkCharacteristicsOpen(false)
    setEditingReception(asset)
    setEditColor(asset.color || '')
    setEditR2Applicability(asset.inputClassifications?.r2Applicability || '')
    setEditDataSanitization(asset.inputClassifications?.dataSanitization || '')
    const fc = displayFcClassifications(asset)
    setEditClassificationF(fc.f || asset.inputClassifications?.f || '')
    setEditClassificationC(fc.c || asset.inputClassifications?.c || '')
    setEditAssetType(asset.asset_type || '')
    const hw = asset.hardwareSpecs || {}
    const proc = hw.processor || ''
    setEditProcessor(proc)
    const brand = hw.processor_brand || inferProcessorBrand(proc) || ''
    setEditProcessorBrand(brand)
    setEditProcessorFamily(
      hw.processor_family || inferProcessorFamily(proc, brand) || ''
    )
    setEditProcessorGeneration(
      hw.processor_generation ||
        inferProcessorGeneration(proc, brand) ||
        inferProcessorGeneration(asset.model || '', brand) ||
        ''
    )
    setNewProcessorDraft('')
    setEditRamCapacity(hw.ram_capacity || '')
    setEditRamType(hw.ram_type || '')
    setEditDiskCapacity(hw.disk_capacity || '')
    setEditDiskType(hw.disk_type || '')
    setEditScreenSize(hw.screen_size || '')
    setEditKeyboardType(hw.keyboard_type || '')
    setEditKeyboardVersion(hw.keyboard_version || '')
    setEditReceptionNotes(asset.receptionNotes || '')
  }, [])

  const closeReceptionEditor = useCallback(() => {
    setEditingReception(null)
    setBulkCharacteristicsOpen(false)
    resetCharacteristicsForm()
  }, [resetCharacteristicsForm])

  const openBulkCharacteristicsEditor = useCallback(() => {
    if (selectedAssetIds.size === 0) {
      toast.warning('Sin selección', 'Selecciona al menos un equipo')
      return
    }
    setEditingReception(null)
    resetCharacteristicsForm()
    setBulkCharacteristicsOpen(true)
  }, [selectedAssetIds.size, resetCharacteristicsForm, toast])

  const addProcessorToCatalog = useCallback(async () => {
    const name = newProcessorDraft.trim()
    if (!name) {
      toast.error('Procesador', 'Escriba el nombre del CPU para agregarlo al catálogo')
      return
    }
    if (!editProcessorBrand) {
      toast.error('Marca CPU', 'Seleccione Intel o AMD antes de agregar al catálogo')
      return
    }
    setAddingProcessor(true)
    try {
      const response = await fetch('/api/maestros/item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'procesador',
          name,
          brand: editProcessorBrand,
          generation: editProcessorGeneration || null,
          family: editProcessorFamily || null,
        }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(payload.error || 'No se pudo agregar el procesador')
      }
      const item = payload.item as {
        id: string
        name: string
        brand?: string | null
        generation?: string | null
        model?: string | null
      }
      setProcessorCatalog((prev) => {
        if (prev.some((p) => p.name.toLowerCase() === item.name.toLowerCase())) return prev
        return [
          ...prev,
          {
            id: item.id,
            name: item.name,
            brand: item.brand ?? editProcessorBrand,
            generation: item.generation ?? (editProcessorGeneration || null),
            family: item.model ?? (editProcessorFamily || null),
          },
        ]
      })
      setEditProcessor(item.name)
      setNewProcessorDraft('')
      toast.success('Catálogo', `Procesador "${item.name}" guardado (${editProcessorBrand})`)
    } catch (error) {
      toast.error('Error', error instanceof Error ? error.message : 'Error al agregar procesador')
    } finally {
      setAddingProcessor(false)
    }
  }, [newProcessorDraft, editProcessorBrand, editProcessorFamily, editProcessorGeneration, toast])

  const saveReceptionFields = useCallback(async () => {
    if (!editingReception) return
    setSavingReception(true)
    try {
      const response = await fetch('/api/inventario/bodega/update-reception-fields', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId: editingReception.id,
          color: editColor || null,
          r2Applicability: editR2Applicability || null,
          dataSanitization: editDataSanitization || null,
          classificationF: editClassificationF || null,
          classificationC: editClassificationC || null,
          assetType: editAssetType || null,
          receptionNotes: editReceptionNotes || null,
          hardwareSpecs: {
            processor: editProcessor || null,
            processor_brand: editProcessorBrand || null,
            processor_generation: editProcessorGeneration || null,
            processor_family: editProcessorFamily || null,
            ram_capacity: editRamCapacity || null,
            ram_type: editRamType || null,
            disk_capacity: editDiskCapacity || null,
            disk_type: editDiskType || null,
            screen_size: editScreenSize || null,
            keyboard_type: editKeyboardType || null,
            keyboard_version: editKeyboardVersion || null,
          },
        }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(payload.error || 'No se pudo guardar')
      }
      toast.success('Guardado', 'Color, clasificación F/C, R2 y sanitización actualizados')
      closeReceptionEditor()
      window.location.reload()
    } catch (error) {
      toast.error('Error', error instanceof Error ? error.message : 'Error desconocido')
    } finally {
      setSavingReception(false)
    }
  }, [
    editingReception,
    editColor,
    editR2Applicability,
    editDataSanitization,
    editClassificationF,
    editClassificationC,
    editAssetType,
    editProcessorBrand,
    editProcessorFamily,
    editProcessorGeneration,
    editProcessor,
    editRamCapacity,
    editRamType,
    editDiskCapacity,
    editDiskType,
    editScreenSize,
    editKeyboardType,
    editKeyboardVersion,
    editReceptionNotes,
    toast,
    closeReceptionEditor,
  ])

  const saveBulkCharacteristics = useCallback(async () => {
    const ids = Array.from(selectedAssetIds)
    if (ids.length === 0) {
      toast.warning('Sin selección', 'Selecciona al menos un equipo')
      return
    }

    const payload: Record<string, unknown> = { assetIds: ids }
    const trimField = (v: string) => v.trim()
    if (trimField(editColor)) payload.color = trimField(editColor)
    if (trimField(editR2Applicability)) payload.r2Applicability = trimField(editR2Applicability)
    if (trimField(editDataSanitization)) payload.dataSanitization = trimField(editDataSanitization)
    if (trimField(editClassificationF)) payload.classificationF = trimField(editClassificationF)
    if (trimField(editClassificationC)) payload.classificationC = trimField(editClassificationC)
    if (trimField(editAssetType)) payload.assetType = trimField(editAssetType)
    if (trimField(editReceptionNotes)) payload.receptionNotes = trimField(editReceptionNotes)

    const hardwareSpecs: Record<string, string> = {}
    if (trimField(editProcessor)) hardwareSpecs.processor = trimField(editProcessor)
    if (trimField(editProcessorBrand)) hardwareSpecs.processor_brand = trimField(editProcessorBrand)
    if (trimField(editProcessorGeneration)) {
      hardwareSpecs.processor_generation = trimField(editProcessorGeneration)
    }
    if (trimField(editProcessorFamily)) hardwareSpecs.processor_family = trimField(editProcessorFamily)
    if (trimField(editRamCapacity)) hardwareSpecs.ram_capacity = trimField(editRamCapacity)
    if (trimField(editRamType)) hardwareSpecs.ram_type = trimField(editRamType)
    if (trimField(editDiskCapacity)) hardwareSpecs.disk_capacity = trimField(editDiskCapacity)
    if (trimField(editDiskType)) hardwareSpecs.disk_type = trimField(editDiskType)
    if (trimField(editScreenSize)) hardwareSpecs.screen_size = trimField(editScreenSize)
    if (trimField(editKeyboardType)) hardwareSpecs.keyboard_type = trimField(editKeyboardType)
    if (trimField(editKeyboardVersion)) hardwareSpecs.keyboard_version = trimField(editKeyboardVersion)
    if (Object.keys(hardwareSpecs).length > 0) {
      payload.hardwareSpecs = hardwareSpecs
    }

    if (Object.keys(payload).length <= 1) {
      toast.warning('Sin datos', 'Completa al menos un campo para aplicar a los seleccionados')
      return
    }

    setSavingBulkCharacteristics(true)
    try {
      const response = await fetch('/api/inventario/bodega/set-selected-reception-fields', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(result.error || 'No se pudieron guardar las características')
      }
      toast.success(
        'Características aplicadas',
        `${result.updated ?? ids.length} equipo(s) actualizado(s)`
      )
      closeReceptionEditor()
      setSelectedAssetIds(new Set())
      setIsSelectionMode(false)
      window.location.reload()
    } catch (error) {
      toast.error('Error', error instanceof Error ? error.message : 'Error al guardar')
    } finally {
      setSavingBulkCharacteristics(false)
    }
  }, [
    selectedAssetIds,
    editColor,
    editR2Applicability,
    editDataSanitization,
    editClassificationF,
    editClassificationC,
    editAssetType,
    editProcessor,
    editProcessorBrand,
    editProcessorFamily,
    editProcessorGeneration,
    editRamCapacity,
    editRamType,
    editDiskCapacity,
    editDiskType,
    editScreenSize,
    editKeyboardType,
    editKeyboardVersion,
    editReceptionNotes,
    toast,
    closeReceptionEditor,
  ])

  const openAssetDetails = useCallback(async (asset: WarehouseAssetRow, opts?: { editReception?: boolean }) => {
    if (!asset.serial_number) return
    if (opts?.editReception) {
      openReceptionEditor(asset)
      return
    }
    setSelectedAsset(asset)
    const serialKey = asset.serial_number

    // Cargar historial de taller
    if (historyCache[serialKey]) {
      setHistoryError(null)
      setHistoryLoading(false)
    } else {
      setHistoryLoading(true)
      setHistoryError(null)

      try {
        const response = await fetch(
          `/api/inventario/bodega/asset-history?serial=${encodeURIComponent(serialKey)}`
        )
        const payload = await response.json()
        if (!response.ok) {
          const message = (payload as { error?: string }).error || 'Error al cargar el historial'
          throw new Error(message)
        }
        setHistoryCache((prev) => ({ ...prev, [serialKey]: payload as AssetHistoryPayload }))
      } catch (error) {
        setHistoryError(error instanceof Error ? error.message : 'Error desconocido')
      } finally {
        setHistoryLoading(false)
      }
    }

    // Cargar historial de auditoría
    setAuditHistoryLoading(true)
    try {
      const auditResponse = await fetch(`/api/auditoria?serie=${encodeURIComponent(serialKey)}`)
      if (auditResponse.ok) {
        const auditData = await auditResponse.json()
        setAuditHistory(Array.isArray(auditData) ? auditData : [])
      } else {
        setAuditHistory([])
      }
    } catch (error) {
      console.error('Error al cargar historial de auditoría:', error)
      setAuditHistory([])
    } finally {
      setAuditHistoryLoading(false)
    }
  }, [historyCache, openReceptionEditor])

  const closeModal = useCallback(() => {
    setSelectedAsset(null)
    setHistoryError(null)
    setHistoryLoading(false)
    setAuditHistory([])
    setAuditHistoryLoading(false)
  }, [])

  const openLocationEditor = useCallback((assetId: string, currentLocation: string | null) => {
    setEditingLocation({ assetId, currentLocation })
    setNewLocation(currentLocation || '')
  }, [])

  const closeLocationEditor = useCallback(() => {
    setEditingLocation(null)
    setNewLocation('')
  }, [])

  const saveLocation = useCallback(async () => {
    if (!editingLocation) return

    setSavingLocation(true)
    try {
      const response = await fetch('/api/inventario/bodega/update-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId: editingLocation.assetId,
          location: newLocation.trim() || null
        })
      })

      if (!response.ok) {
        throw new Error('Error al actualizar la ubicación')
      }

      window.location.reload()
    } catch (error) {
      toast.error('Error al guardar', error instanceof Error ? error.message : 'Error desconocido')
    } finally {
      setSavingLocation(false)
    }
  }, [editingLocation, newLocation, toast])

  const handleRemoveFromWarehouse = useCallback(async (assetId: string, serial?: string | null) => {
    if (!confirm(`¿Eliminar el activo ${serial || assetId} de Bodega Recepción?`)) return

    setIsRemovingAsset(assetId)
    try {
      const response = await fetch('/api/inventario/bodega/remove-asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId })
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data?.error || 'No fue posible eliminar el activo')
      }

      toast.success('Activo eliminado', 'Se removió de Bodega Recepción.')
      window.location.reload()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error desconocido'
      toast.error('Error al eliminar', message)
    } finally {
      setIsRemovingAsset(null)
    }
  }, [toast])

  const openPriceEditor = useCallback((
    assetId: string,
    currentPrice: number | null,
    field: 'cost_amount' | 'sales_price' = 'cost_amount'
  ) => {
    setEditingPrice({ assetId, currentPrice, field })
    setNewPrice(currentPrice != null ? String(currentPrice) : '')
  }, [])

  const closePriceEditor = useCallback(() => {
    setEditingPrice(null)
    setNewPrice('')
  }, [])

  const savePrice = useCallback(async () => {
    if (!editingPrice) return

    const priceValue = parseFloat(newPrice)
    if (isNaN(priceValue) || priceValue < 0) {
      toast.warning('Precio inválido', 'Ingresa un monto válido (≥ 0)')
      return
    }

    setSavingPrice(true)
    try {
      const response = await fetch('/api/inventario/bodega/update-price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId: editingPrice.assetId,
          price: priceValue,
          field: editingPrice.field,
        }),
      })

      if (!response.ok) {
        throw new Error('Error al actualizar el precio')
      }

      window.location.reload()
    } catch (error) {
      toast.error('Error al guardar', error instanceof Error ? error.message : 'Error desconocido')
    } finally {
      setSavingPrice(false)
    }
  }, [editingPrice, newPrice, toast])

  const openBatchPriceEditor = useCallback((batchId: string, batchCode: string, warehouseCode: string) => {
    setEditingBatchPrice({ batchId, batchCode, warehouseCode })
    setNewBatchPrice('')
    setBatchPriceKind('cost')
  }, [])

  const closeBatchPriceEditor = useCallback(() => {
    setEditingBatchPrice(null)
    setNewBatchPrice('')
    setBatchPriceKind('cost')
  }, [])

  const saveBatchPrice = useCallback(async () => {
    if (!editingBatchPrice) return

    const totalPrice = parseFloat(newBatchPrice)
    if (isNaN(totalPrice) || totalPrice <= 0) {
      toast.warning('Precio inválido', 'Ingresa un total mayor a 0')
      return
    }

    setSavingBatchPrice(true)
    try {
      const response = await fetch('/api/inventario/bodega/set-batch-price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: editingBatchPrice.batchId,
          warehouseCode: editingBatchPrice.warehouseCode,
          totalPrice,
          kind: batchPriceKind,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Error al asignar precio al lote')
      }

      const pricePerUnit = (totalPrice / result.count).toFixed(2)
      const label = batchPriceKind === 'sale' ? 'venta' : 'compra'
      toast.success(
        'Precio asignado',
        `Total Q${totalPrice.toFixed(2)} (${label}) → Q${pricePerUnit} c/u en ${result.count} equipos`
      )
      closeBatchPriceEditor()
      window.location.reload()
    } catch (error) {
      toast.error('Error', error instanceof Error ? error.message : 'Error al guardar')
    } finally {
      setSavingBatchPrice(false)
    }
  }, [editingBatchPrice, newBatchPrice, batchPriceKind, closeBatchPriceEditor, toast])

  const savePurchasePaste = useCallback(async () => {
    const lines = purchasePasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)

    const rows: Array<{ serial: string; cost: number }> = []
    for (const line of lines) {
      const parts = line.split(/[\t,;]+/).map((p) => p.trim()).filter(Boolean)
      if (parts.length < 2) continue
      const serial = parts[0]
      const costRaw = parts[parts.length - 1].replace(/[Qq$\s]/g, '').replace(',', '.')
      const cost = parseFloat(costRaw)
      if (!serial || isNaN(cost)) continue
      rows.push({ serial, cost })
    }

    if (rows.length === 0) {
      toast.warning('Sin filas', 'Pega líneas: SERIE[TAB]COSTO (desde Excel)')
      return
    }

    setSavingPurchasePaste(true)
    try {
      const response = await fetch('/api/inventario/bodega/set-purchase-costs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Error al guardar costos')

      const missing = Array.isArray(result.missing) ? result.missing.length : 0
      toast.success(
        'Costos de compra',
        `Actualizados: ${result.updated || 0}${missing ? ` · No encontrados: ${missing}` : ''}`
      )
      setPurchasePasteOpen(false)
      setPurchasePasteText('')
      window.location.reload()
    } catch (error) {
      toast.error('Error', error instanceof Error ? error.message : 'Error al guardar')
    } finally {
      setSavingPurchasePaste(false)
    }
  }, [purchasePasteText, toast])

  const currentHistory = selectedAsset?.serial_number ? historyCache[selectedAsset.serial_number] : null
  const workOrder = currentHistory?.workOrder ?? null
  const qcSummaryLabel = workOrder
    ? workOrder.qcPassed === true
      ? 'QC aprobado'
      : workOrder.qcPassed === false
        ? 'QC fallido'
        : 'QC pendiente'
    : 'QC pendiente'
  const qcSummaryClass = workOrder
    ? workOrder.qcPassed === true
      ? 'text-emerald-400'
      : workOrder.qcPassed === false
        ? 'text-red-400'
        : 'text-surface-500'
    : 'text-surface-500'

  // Get selected asset objects
  const selectedAssetObjects = sections
    .flatMap(s => s.assets)
    .filter(a => selectedAssetIds.has(a.id))

  if (displaySections.length === 0) {
    return null
  }
  // Vista por bodega (unified=false): mostrar tabla aunque esté vacía (destrucción, traslados).
  if (unified && displaySections.every((s) => s.assets.length === 0)) {
    return null
  }

  return (
    <div className="space-y-6 pb-24">
      {displaySections.map((section) => {
        const showPriceWipe =
          unified || section.code === 'BOD-REM' || section.code === 'BOD-VAL'
        const showQcColumn = unified || section.code !== 'BOD-REC'
        const filteredAssets = (() => {
          const filtered = section.assets.filter((asset) =>
            assetMatchesFilters(asset, columnFilters)
          )
          if (!sortState) return filtered
          const { columnId, dir } = sortState
          const factor = dir === 'asc' ? 1 : -1
          return [...filtered].sort((a, b) => {
            const va = getColumnFilterValue(a, columnId)
            const vb = getColumnFilterValue(b, columnId)
            if (columnId === 'cost' || columnId === 'price') {
              const na = Number(va)
              const nb = Number(vb)
              if (Number.isFinite(na) && Number.isFinite(nb)) {
                return (na - nb) * factor
              }
            }
            return (
              va.localeCompare(vb, 'es', { numeric: true, sensitivity: 'base' }) * factor
            )
          })
        })()

        const totalPages = Math.max(1, Math.ceil(filteredAssets.length / pageSize))
        const rawPage = sectionPages[section.key] ?? 1
        const safePage = Math.min(Math.max(1, rawPage), totalPages)
        const pageFrom =
          filteredAssets.length === 0 ? 0 : (safePage - 1) * pageSize + 1
        const pageTo = Math.min(safePage * pageSize, filteredAssets.length)
        const paginatedAssets = filteredAssets.slice(
          (safePage - 1) * pageSize,
          safePage * pageSize
        )

        return (
        <div key={section.key} className="bg-white dark:bg-[#1a1f2e] border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden shadow-sm dark:shadow-none transition-colors duration-300 min-w-0 max-w-full">
          <div className="bg-indigo-600 dark:bg-[#1a1f2e] px-6 py-4 flex items-center justify-between border-b border-indigo-500 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <Warehouse className="w-6 h-6 text-white" />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-white">
                    {section.name || 'Sin Bodega Asignada'}
                  </h2>
                  {section.status && (
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${section.status === 'activa'
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30'
                      : section.status === 'inactiva'
                        ? 'bg-gray-500/20 text-gray-200 border border-gray-500/30'
                        : section.status === 'mantenimiento'
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
                          : section.status === 'cerrada'
                            ? 'bg-red-500/20 text-red-200 border border-red-500/30'
                            : 'bg-surface-500/20 text-surface-200 border border-surface-500/30'
                      }`}>
                      {section.status === 'activa' ? 'Activa' :
                        section.status === 'inactiva' ? 'Inactiva' :
                          section.status === 'mantenimiento' ? 'Mantenimiento' :
                            section.status === 'cerrada' ? 'Cerrada' :
                              section.status}
                    </span>
                  )}
                </div>
                <p className="text-indigo-200 text-sm">{section.code}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="bg-white/20 px-4 py-1.5 rounded-full text-white font-semibold flex items-center gap-2">
                <Package className="w-4 h-4" />
                {activeFilterCount > 0
                  ? `${filteredAssets.length}/${section.assets.length}`
                  : section.assets.length}
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllColumnFilters}
                  className="px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white text-xs font-semibold hover:bg-white/20"
                  title="Limpiar filtros de columna"
                >
                  Limpiar filtros ({activeFilterCount})
                </button>
              )}

              <button
                type="button"
                onClick={() => void exportSectionExcel(section.key, section.code, filteredAssets)}
                disabled={exportingSectionKey === section.key}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-sky-300/40 bg-sky-500/20 text-white text-xs font-semibold hover:bg-sky-500/30 disabled:opacity-50"
                title="Descargar Excel de la vista actual (respeta filtros de columna)"
              >
                <Download className="w-4 h-4" />
                {exportingSectionKey === section.key ? 'Exportando…' : 'Exportar'}
              </button>

              <button
                type="button"
                onClick={() => setPurchasePasteOpen(true)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-emerald-300/40 bg-emerald-500/20 text-white text-xs font-semibold hover:bg-emerald-500/30"
                title="Pegar serie + costo de compra desde Excel"
              >
                Costos compra
              </button>

              {section.code === 'BOD-REC' ? (
                <button
                  type="button"
                  onClick={() => setProjectBulkSection(section)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-violet-300/40 bg-violet-500/25 text-white text-xs font-semibold hover:bg-violet-500/35"
                  title="Clasificar el restante de un ORD y enviar todo a Bodega Valorización (BOD-VAL)"
                >
                  <ClipboardList className="w-4 h-4" />
                  Diagnóstico proyecto
                </button>
              ) : null}

              <button
                onClick={handleToggleSelectionMode}
                className={`
                        flex items-center gap-2 px-4 py-1.5 rounded-lg border transition-all text-sm font-semibold
                        ${isSelectionMode
                    ? 'bg-white text-indigo-600 border-white hover:bg-gray-100'
                    : 'bg-indigo-700 text-white border-indigo-500 hover:bg-indigo-500'
                  }
                    `}
                title="Seleccionar equipos para trasladar o cambiar precio de venta"
              >
                {isSelectionMode ? (
                  <>
                    <X className="w-4 h-4" />
                    Cancelar selección
                  </>
                ) : (
                  <>
                    <CheckSquare className="w-4 h-4" />
                    Seleccionar
                  </>
                )}
              </button>



              <TableColumnSelector
                visibleColumns={visibleColumns}
                onToggle={handleToggleColumn}
                showBodegaOption={unified}
              />
            </div>
          </div>

          <WarehouseTableScrollArea>
            <table className="w-full min-w-max text-[10px] leading-none">
              <thead>
                <tr className="font-black uppercase tracking-wide text-gray-900 dark:text-white border-b border-gray-100 dark:border-surface-800 whitespace-nowrap">
                  {isSelectionMode && (
                    <th className="w-8 px-1.5 py-1.5 text-center">
                      <input
                        type="checkbox"
                        className="rounded border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-indigo-600 focus:ring-indigo-500/20 cursor-pointer w-3.5 h-3.5 transition-all"
                        onChange={(e) => toggleSelectAll(paginatedAssets, e.target.checked)}
                        checked={
                          paginatedAssets.some((a) => a.status !== 'destroyed') &&
                          paginatedAssets
                            .filter((a) => a.status !== 'destroyed')
                            .every((a) => selectedAssetIds.has(a.id))
                        }
                        title="Seleccionar equipos visibles en esta página"
                      />
                    </th>
                  )}
                  <th className="text-left px-1.5 py-1.5 text-gray-900 dark:text-gray-100">
                    <ExcelColumnFilter
                      label="Serie"
                      options={collectColumnOptions(section.assets, 'serial')}
                      selected={columnFilters.serial ?? null}
                      onChange={(next) => setColumnFilter('serial', next)}
                      sortDir={sortState?.columnId === 'serial' ? sortState.dir : null}
                      onSort={(dir) => setColumnSort('serial', dir)}
                    />
                  </th>
                  {showBodegaColumn && (
                    <th className="text-left px-1.5 py-1.5 text-indigo-700 dark:text-indigo-300">
                      <ExcelColumnFilter
                        label="Bodega"
                        options={collectColumnOptions(section.assets, 'bodega')}
                        selected={columnFilters.bodega ?? null}
                        onChange={(next) => setColumnFilter('bodega', next)}
                        sortDir={sortState?.columnId === 'bodega' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('bodega', dir)}
                      />
                    </th>
                  )}
                  {showModuleColumn && (
                    <th className="text-left px-1.5 py-1.5 text-violet-700 dark:text-violet-300">
                      <ExcelColumnFilter
                        label="Módulo"
                        options={collectColumnOptions(section.assets, 'module')}
                        selected={columnFilters.module ?? null}
                        onChange={(next) => setColumnFilter('module', next)}
                        sortDir={sortState?.columnId === 'module' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('module', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.project && (
                    <th className="text-left px-1.5 py-1.5 text-sky-700 dark:text-sky-300">
                      <ExcelColumnFilter
                        label="Project #"
                        options={collectColumnOptions(section.assets, 'project')}
                        selected={columnFilters.project ?? null}
                        onChange={(next) => setColumnFilter('project', next)}
                        sortDir={sortState?.columnId === 'project' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('project', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.manufacturer && (
                    <th className="text-left px-1.5 py-1.5 text-gray-900 dark:text-gray-100">
                      <ExcelColumnFilter
                        label="Marca"
                        options={collectColumnOptions(section.assets, 'manufacturer')}
                        selected={columnFilters.manufacturer ?? null}
                        onChange={(next) => setColumnFilter('manufacturer', next)}
                        sortDir={sortState?.columnId === 'manufacturer' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('manufacturer', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.model && (
                    <th className="text-left px-1.5 py-1.5 text-gray-900 dark:text-gray-100">
                      <ExcelColumnFilter
                        label="Modelo"
                        options={collectColumnOptions(section.assets, 'model')}
                        selected={columnFilters.model ?? null}
                        onChange={(next) => setColumnFilter('model', next)}
                        sortDir={sortState?.columnId === 'model' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('model', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.condition && (
                    <th className="text-center px-1.5 py-1.5 text-violet-700 dark:text-violet-300">
                      <ExcelColumnFilter
                        label="Condición"
                        align="center"
                        options={collectColumnOptions(section.assets, 'condition')}
                        selected={columnFilters.condition ?? null}
                        onChange={(next) => setColumnFilter('condition', next)}
                        sortDir={sortState?.columnId === 'condition' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('condition', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.asset_type && (
                    <th className="text-left px-1.5 py-1.5 text-gray-700 dark:text-gray-300">
                      <ExcelColumnFilter
                        label="Tipo"
                        options={collectColumnOptions(section.assets, 'asset_type')}
                        selected={columnFilters.asset_type ?? null}
                        onChange={(next) => setColumnFilter('asset_type', next)}
                        sortDir={sortState?.columnId === 'asset_type' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('asset_type', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.color && (
                    <th className="text-center px-1.5 py-1.5 text-gray-700 dark:text-gray-400">
                      <ExcelColumnFilter
                        label="Color"
                        align="center"
                        options={collectColumnOptions(section.assets, 'color')}
                        selected={columnFilters.color ?? null}
                        onChange={(next) => setColumnFilter('color', next)}
                        sortDir={sortState?.columnId === 'color' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('color', dir)}
                      />
                    </th>
                  )}
                  {showQcColumn && visibleColumns.qc_out && (
                    <th className="text-center px-1.5 py-1.5 text-emerald-700 dark:text-emerald-400">
                      <ExcelColumnFilter
                        label="F / C"
                        align="center"
                        options={collectColumnOptions(section.assets, 'qc_out')}
                        selected={columnFilters.qc_out ?? null}
                        onChange={(next) => setColumnFilter('qc_out', next)}
                        sortDir={sortState?.columnId === 'qc_out' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('qc_out', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.rec_in && (
                    <th className="text-center px-1.5 py-1.5 text-indigo-700 dark:text-indigo-400">
                      <ExcelColumnFilter
                        label="R2"
                        align="center"
                        options={collectColumnOptions(section.assets, 'rec_in')}
                        selected={columnFilters.rec_in ?? null}
                        onChange={(next) => setColumnFilter('rec_in', next)}
                        sortDir={sortState?.columnId === 'rec_in' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('rec_in', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.specs && (
                    <th className="text-left px-1.5 py-1.5 text-cyan-700 dark:text-cyan-400 whitespace-nowrap">
                      Specs
                    </th>
                  )}
                  {visibleColumns.location && (
                    <th className="text-center px-1.5 py-1.5 text-amber-700 dark:text-amber-500">
                      <ExcelColumnFilter
                        label="Ubic."
                        align="center"
                        options={collectColumnOptions(section.assets, 'location')}
                        selected={columnFilters.location ?? null}
                        onChange={(next) => setColumnFilter('location', next)}
                        sortDir={sortState?.columnId === 'location' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('location', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.cost && (
                    <th className="text-center px-1.5 py-1.5 text-amber-700 dark:text-amber-400 font-mono">
                      <ExcelColumnFilter
                        label="Costo"
                        align="center"
                        options={collectColumnOptions(section.assets, 'cost')}
                        selected={columnFilters.cost ?? null}
                        onChange={(next) => setColumnFilter('cost', next)}
                        sortDir={sortState?.columnId === 'cost' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('cost', dir)}
                      />
                    </th>
                  )}
                  {showPriceWipe && visibleColumns.price && (
                    <th className="text-center px-1.5 py-1.5 text-emerald-700 dark:text-emerald-400 font-mono">
                      <ExcelColumnFilter
                        label="P. Base"
                        align="center"
                        options={collectColumnOptions(section.assets, 'price')}
                        selected={columnFilters.price ?? null}
                        onChange={(next) => setColumnFilter('price', next)}
                        sortDir={sortState?.columnId === 'price' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('price', dir)}
                      />
                    </th>
                  )}
                  {showPriceWipe && visibleColumns.wipe && (
                    <th className="text-center px-1.5 py-1.5 text-rose-700 dark:text-rose-400">
                      <ExcelColumnFilter
                        label="Wipe"
                        align="center"
                        options={collectColumnOptions(section.assets, 'wipe')}
                        selected={columnFilters.wipe ?? null}
                        onChange={(next) => setColumnFilter('wipe', next)}
                        sortDir={sortState?.columnId === 'wipe' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('wipe', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.ticket && (
                    <th className="text-center px-1.5 py-1.5 text-green-700 dark:text-green-400">
                      <ExcelColumnFilter
                        label="Ticket"
                        align="center"
                        options={collectColumnOptions(section.assets, 'ticket')}
                        selected={columnFilters.ticket ?? null}
                        onChange={(next) => setColumnFilter('ticket', next)}
                        sortDir={sortState?.columnId === 'ticket' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('ticket', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.batch && (
                    <th className="text-left px-1.5 py-1.5 text-gray-700 dark:text-gray-400">
                      <ExcelColumnFilter
                        label="Lote"
                        options={collectColumnOptions(section.assets, 'batch')}
                        selected={columnFilters.batch ?? null}
                        onChange={(next) => setColumnFilter('batch', next)}
                        sortDir={sortState?.columnId === 'batch' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('batch', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.box && (
                    <th className="text-center px-1.5 py-1.5 text-sky-700 dark:text-sky-400 font-mono">
                      Caja
                    </th>
                  )}
                  {visibleColumns.received && (
                    <th className="text-center px-1.5 py-1.5 text-sky-700 dark:text-sky-400 font-mono">
                      <ExcelColumnFilter
                        label="Recib."
                        align="center"
                        options={collectColumnOptions(section.assets, 'received')}
                        selected={columnFilters.received ?? null}
                        onChange={(next) => setColumnFilter('received', next)}
                        sortDir={sortState?.columnId === 'received' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('received', dir)}
                      />
                    </th>
                  )}
                  {visibleColumns.transfer && (
                    <th className="text-center px-1.5 py-1.5 text-purple-700 dark:text-purple-400 font-mono">
                      <ExcelColumnFilter
                        label="Traslad."
                        align="center"
                        options={collectColumnOptions(section.assets, 'transfer')}
                        selected={columnFilters.transfer ?? null}
                        onChange={(next) => setColumnFilter('transfer', next)}
                        sortDir={sortState?.columnId === 'transfer' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('transfer', dir)}
                      />
                    </th>
                  )}
                  {isDestructionContext && visibleColumns.status && (
                    <th className="text-center px-1.5 py-1.5 text-rose-700 dark:text-rose-400 font-mono">
                      <ExcelColumnFilter
                        label="Status"
                        align="center"
                        options={collectColumnOptions(section.assets, 'status')}
                        selected={columnFilters.status ?? null}
                        onChange={(next) => setColumnFilter('status', next)}
                        sortDir={sortState?.columnId === 'status' ? sortState.dir : null}
                        onSort={(dir) => setColumnSort('status', dir)}
                      />
                    </th>
                  )}
                  <th className="text-center px-1.5 py-1.5 text-gray-700 dark:text-gray-400 whitespace-nowrap">
                    Acc.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 transition-colors duration-300">
                {filteredAssets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={20}
                      className="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400"
                    >
                      {section.assets.length === 0
                        ? section.code === 'BOD-DES'
                          ? 'No hay equipos en destrucción. Usa «Trasladar» desde otra bodega o envía desde Taller → acción Destrucción.'
                          : section.code === 'BOD-PWB'
                            ? 'No hay equipos en cola de borrado (estado Recibido / Borrando sin certificar).'
                            : 'No hay equipos en esta bodega.'
                        : 'Sin resultados con los filtros aplicados'}
                    </td>
                  </tr>
                ) : null}
                {paginatedAssets.map((asset, idx) => (
                  <tr key={asset.id} className={cn(
                    "transition-colors duration-300 border-b border-gray-100 dark:border-gray-800 whitespace-nowrap",
                    selectedAssetIds.has(asset.id)
                      ? "bg-emerald-50 dark:bg-emerald-900/20"
                      : asset.status === 'destroyed'
                        ? "bg-red-50 dark:bg-red-900/10 opacity-75"
                        : idx % 2 === 0
                          ? "bg-white dark:bg-[#1a1f2e]"
                          : "bg-gray-50 dark:bg-[#242936]",
                    "hover:bg-indigo-50/50 dark:hover:bg-[#2d3548] group"
                  )}>
                    {isSelectionMode && (
                      <td className="px-1.5 py-1 text-center">
                        <input
                          type="checkbox"
                          className="rounded border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-indigo-600 focus:ring-indigo-500/20 cursor-pointer w-3.5 h-3.5 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                          checked={selectedAssetIds.has(asset.id)}
                          onChange={() => toggleSelection(asset.id)}
                          disabled={asset.status === 'destroyed'}
                        />
                      </td>
                    )}
                    <td className="px-1.5 py-1">
                      {asset.serial_number ? (
                        <button
                          type="button"
                          onClick={() => {
                            const wh = asset.warehouse_code || section.code
                            if (opensEquipmentEditorOnSerial(wh, section.code)) {
                              openReceptionEditor(asset)
                            } else {
                              void openAssetDetails(asset)
                            }
                          }}
                          className="font-mono text-indigo-600 dark:text-indigo-400 text-[10px] font-black tracking-tight hover:underline whitespace-nowrap"
                          title="Editar detalle del equipo"
                        >
                          {asset.serial_number}
                        </button>
                      ) : (
                        <span className="font-mono text-gray-400 text-[10px] font-black">-</span>
                      )}
                    </td>
                    {showBodegaColumn && (
                      <td className="px-1.5 py-1 whitespace-nowrap">
                        {asset.warehouse_code ? (
                          <span
                            className="inline-flex flex-col gap-0.5 rounded border border-indigo-200 dark:border-indigo-700/50 bg-indigo-50 dark:bg-indigo-500/10 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-indigo-800 dark:text-indigo-300"
                            title={asset.warehouse_name || asset.warehouse_code}
                          >
                            <span>{asset.warehouse_code}</span>
                            {asset.warehouse_name ? (
                              <span className="normal-case font-bold text-[8px] text-indigo-600/80 dark:text-indigo-400/80 max-w-[110px] truncate">
                                {asset.warehouse_name}
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <span className="text-rose-500 text-[9px] font-black uppercase">Sin bodega</span>
                        )}
                      </td>
                    )}
                    {showModuleColumn && (
                      <td className="px-1.5 py-1 whitespace-nowrap">
                        {asset.module_label ? (
                          <span
                            className="inline-flex rounded border border-violet-200 dark:border-violet-700/50 bg-violet-50 dark:bg-violet-500/10 px-1.5 py-0.5 text-[9px] font-black text-violet-900 dark:text-violet-300"
                            title={asset.status || asset.module_label}
                          >
                            {asset.module_label}
                          </span>
                        ) : (
                          <span className="text-rose-500 text-[9px] font-black uppercase">Sin módulo</span>
                        )}
                      </td>
                    )}
                    {visibleColumns.project && (
                      <td className="px-1.5 py-1 whitespace-nowrap">
                        {getAssetProjectNumber(asset) ? (
                          <span
                            className="font-mono text-[10px] font-black text-sky-700 dark:text-sky-300"
                            title={`Project # ${getAssetProjectNumber(asset)}`}
                          >
                            {getAssetProjectNumber(asset)}
                          </span>
                        ) : (
                          <span className="text-gray-300 dark:text-gray-600 text-[10px] font-black">-</span>
                        )}
                      </td>
                    )}
                    {visibleColumns.manufacturer && (
                      <td className="px-1.5 py-1">
                        <Text variant="body" className="font-black uppercase text-[10px] whitespace-nowrap" title={asset.manufacturer || ''}>{asset.manufacturer || '-'}</Text>
                      </td>
                    )}
                    {visibleColumns.model && (
                      <td className="px-1.5 py-1">
                        <Text variant="secondary" className="font-bold text-[10px] whitespace-nowrap" title={asset.model || ''}>{asset.model || '-'}</Text>
                      </td>
                    )}
                    {visibleColumns.condition && (
                      <td className="px-1.5 py-1 text-center whitespace-nowrap">
                        {asset.condition_grade ? (
                          <span
                            className={cn(
                              'inline-flex rounded border px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide',
                              conditionBadgeClass(asset.condition_grade)
                            )}
                            title={formatConditionLabel(asset.condition_grade)}
                          >
                            {asset.condition_grade === 'Scrap' ? 'Grade D' : asset.condition_grade.replace('Grade ', '')}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-[9px] font-black uppercase opacity-40">-</span>
                        )}
                      </td>
                    )}
                    {visibleColumns.asset_type && (
                      <td className="px-1.5 py-1">
                        <Text variant="muted" className="font-bold uppercase text-[10px] whitespace-nowrap">{asset.asset_type || '-'}</Text>
                      </td>
                    )}
                    {visibleColumns.color && (
                      <td className="px-1.5 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => openReceptionEditor(asset)}
                          className="text-center whitespace-nowrap"
                          title="Cargar / editar color"
                        >
                          <Text variant="muted" className={cn(
                            "font-bold uppercase text-[10px] whitespace-nowrap",
                            asset.color ? "text-emerald-600 dark:text-emerald-400" : "text-purple-500 hover:underline"
                          )}>
                            {asset.color || 'Cargar'}
                          </Text>
                        </button>
                      </td>
                    )}
                    {showQcColumn && visibleColumns.qc_out && (
                      <td className="px-1.5 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => openReceptionEditor(asset)}
                          className="inline-flex items-center justify-center gap-0.5 font-black whitespace-nowrap"
                          title="Cargar / editar clasificación F y C"
                        >
                          {(() => {
                            const { f, c } = displayFcClassifications(asset)
                            if (!f && !c) {
                              return (
                                <span className="text-purple-500 text-[9px] font-black uppercase hover:underline">
                                  Cargar
                                </span>
                              )
                            }
                            return (
                              <>
                                {f ? (
                                  <span className="rounded border border-purple-200 dark:border-purple-700 bg-purple-100 dark:bg-purple-900/30 px-1.5 py-0.5 text-[9px] font-black uppercase text-purple-900 dark:text-purple-400">
                                    {f}
                                  </span>
                                ) : null}
                                {c ? (
                                  <span className="rounded border border-amber-200 dark:border-amber-700 bg-amber-100 dark:bg-amber-900/30 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-900 dark:text-amber-300">
                                    {c}
                                  </span>
                                ) : null}
                              </>
                            )
                          })()}
                        </button>
                      </td>
                    )}
                    {visibleColumns.rec_in && (
                      <td className="px-1.5 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => openReceptionEditor(asset)}
                          className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap"
                          title="Cargar / editar R2 y sanitización"
                        >
                          {(asset.inputClassifications?.r2Applicability || asset.inputClassifications?.dataSanitization) ? (
                            <>
                              {asset.inputClassifications?.r2Applicability && (
                                <span className="rounded border border-blue-200 dark:border-blue-700 bg-blue-100 dark:bg-blue-900/30 px-1.5 py-0.5 text-[9px] font-black uppercase text-blue-900 dark:text-blue-300">
                                  {asset.inputClassifications.r2Applicability}
                                </span>
                              )}
                              {asset.inputClassifications?.dataSanitization && (
                                <span className="rounded border border-violet-200 dark:border-violet-700 bg-violet-100 dark:bg-violet-900/30 px-1.5 py-0.5 text-[9px] font-black uppercase text-violet-900 dark:text-violet-300">
                                  {asset.inputClassifications.dataSanitization}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-purple-500 text-[9px] font-black uppercase hover:underline">
                              Cargar
                            </span>
                          )}
                        </button>
                      </td>
                    )}
                    {visibleColumns.specs && (
                      <td className="px-1.5 py-1 max-w-[120px]">
                        <button
                          type="button"
                          onClick={() => openReceptionEditor(asset)}
                          className="w-full text-left flex items-center gap-1 text-[9px] font-bold whitespace-nowrap overflow-hidden hover:opacity-90"
                          title="Editar especificaciones"
                        >
                          {asset.hardwareSpecs.processor && (
                            <div className="flex items-center gap-1">
                              <span className="text-gray-400 dark:text-gray-500 uppercase tracking-wide font-black shrink-0">CPU:</span>
                              <span
                                className="text-cyan-700 dark:text-cyan-400 font-black truncate"
                                title={asset.hardwareSpecs.processor}
                              >
                                {asset.hardwareSpecs.processor_brand
                                  ? `${asset.hardwareSpecs.processor_brand} · `
                                  : ''}
                                {asset.hardwareSpecs.processor_family
                                  ? `${asset.hardwareSpecs.processor_family} · `
                                  : ''}
                                {asset.hardwareSpecs.processor}
                                {asset.hardwareSpecs.processor_generation
                                  ? ` (${asset.hardwareSpecs.processor_generation})`
                                  : ''}
                              </span>
                            </div>
                          )}
                          {(asset.hardwareSpecs.ram_capacity || asset.hardwareSpecs.ram_type) && (
                            <div className="flex items-center gap-1">
                              <span className="text-gray-400 dark:text-gray-500 uppercase tracking-wide font-black shrink-0">RAM:</span>
                              <span className="text-emerald-700 dark:text-emerald-400 font-black truncate">{asset.hardwareSpecs.ram_capacity || '-'}{asset.hardwareSpecs.ram_type ? ` (${asset.hardwareSpecs.ram_type})` : ''}</span>
                            </div>
                          )}
                          {(asset.hardwareSpecs.disk_capacity || asset.hardwareSpecs.disk_type) && (
                            <div className="flex items-center gap-1">
                              <span className="text-gray-400 dark:text-gray-500 uppercase tracking-wide font-black shrink-0">Disco:</span>
                              <span className="text-purple-700 dark:text-purple-400 font-black truncate">{asset.hardwareSpecs.disk_capacity || '-'}{asset.hardwareSpecs.disk_type ? ` (${asset.hardwareSpecs.disk_type})` : ''}</span>
                            </div>
                          )}
                          {(asset.hardwareSpecs.screen_size ||
                            asset.hardwareSpecs.keyboard_type ||
                            asset.hardwareSpecs.keyboard_version) && (
                            <div className="flex items-center gap-1">
                              <span className="text-gray-400 dark:text-gray-500 uppercase tracking-wide font-black shrink-0">UI:</span>
                              <span className="text-slate-600 dark:text-slate-300 font-black truncate">
                                {[asset.hardwareSpecs.screen_size, asset.hardwareSpecs.keyboard_type, asset.hardwareSpecs.keyboard_version]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </div>
                          )}
                          {asset.receptionNotes && (
                            <div className="flex items-start gap-1 mt-0.5 border-t border-gray-100 dark:border-gray-800 pt-0.5">
                              <span className="text-amber-600 dark:text-amber-500 font-black italic truncate max-w-[150px]" title={asset.receptionNotes}>
                                &quot;{asset.receptionNotes}&quot;
                              </span>
                            </div>
                          )}
                          {!asset.hardwareSpecs.processor &&
                            !asset.hardwareSpecs.ram_capacity &&
                            !asset.hardwareSpecs.disk_capacity &&
                            !asset.hardwareSpecs.screen_size &&
                            !asset.hardwareSpecs.keyboard_type &&
                            !asset.receptionNotes && (
                            <span className="text-purple-500 font-black uppercase tracking-widest hover:underline">
                              Cargar
                            </span>
                          )}
                        </button>
                      </td>
                    )}
                    {visibleColumns.location && (
                      <td className="px-1.5 py-1 text-center whitespace-nowrap">
                        {asset.status === 'destroyed' ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-red-100 dark:bg-rose-500/10 px-1.5 py-0.5 text-[9px] font-black text-red-900 dark:text-rose-400 border border-red-200 dark:border-rose-500/20 uppercase">
                            <Trash2 className="w-3 h-3" /> DEST
                          </span>
                        ) : asset.batch_location ? (
                          <button
                            type="button"
                            onClick={() => openLocationEditor(asset.id, asset.batch_location)}
                            className="text-amber-700 dark:text-amber-500 font-mono text-[10px] font-black bg-amber-50 dark:bg-amber-500/5 px-1.5 py-0.5 rounded border border-amber-100 dark:border-amber-500/10 hover:underline"
                            title="Editar ubicación"
                          >
                            {asset.batch_location}
                          </button>
                        ) : (
                          <button
                            onClick={() => openLocationEditor(asset.id, null)}
                            className="bg-gray-50 dark:bg-gray-800/50 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded text-[9px] font-black border border-gray-100 dark:border-gray-700 uppercase hover:bg-indigo-50 dark:hover:bg-indigo-500/10"
                          >
                            Asignar
                          </button>
                        )}
                      </td>
                    )}
                    {visibleColumns.cost && (
                      <td className="px-1.5 py-1 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openPriceEditor(asset.id, asset.cost_amount ?? null, 'cost_amount')}
                          className="text-amber-700 dark:text-amber-400 font-bold text-[10px] hover:underline"
                          title="Editar costo de compra"
                        >
                          {asset.cost_amount != null && asset.cost_amount > 0
                            ? `Q ${asset.cost_amount.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : 'Asignar'}
                        </button>
                      </td>
                    )}
                    {showPriceWipe && visibleColumns.price && (
                      <td className="px-1.5 py-1 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openPriceEditor(asset.id, asset.sales_price, 'sales_price')}
                          className="text-emerald-700 dark:text-emerald-400 font-bold text-[10px] hover:underline"
                          title={(() => {
                            const specs = asset.specifications as Record<string, unknown> | null
                            const base = specs?.precio_base_usd
                            const ref = specs?.precio_ref_usd
                            const adj = (specs?.pricing_adjustments || {}) as Record<string, unknown>
                            const parts = [
                              'Precio base = precio de venta',
                              ref != null ? `Ref USD ${ref}` : null,
                              base != null ? `Base USD ${base}` : null,
                              adj.ac_adapter_usd ? `A/C -${adj.ac_adapter_usd}` : null,
                              adj.battery_usd ? `Bat -${adj.battery_usd}` : null,
                              adj.lcd_touch_usd ? `LCD -${adj.lcd_touch_usd}` : null,
                            ].filter(Boolean)
                            return parts.join(' · ')
                          })()}
                        >
                          {asset.sales_price
                            ? `Q ${asset.sales_price.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : 'Asignar'}
                        </button>
                      </td>
                    )}
                    {showPriceWipe && visibleColumns.wipe && (
                      <td className="px-1.5 py-1 text-center whitespace-nowrap">
                        {asset.status === 'wiped' || asset.wipe_status === 'success' ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 dark:bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-black text-emerald-900 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 uppercase">
                            <ShieldCheck className="w-3 h-3" /> OK
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded bg-gray-50 dark:bg-gray-800/50 px-1.5 py-0.5 text-[9px] font-black text-gray-400 border border-gray-100 dark:border-gray-800 uppercase opacity-60">
                            Falta
                          </span>
                        )}
                      </td>
                    )}
                    {visibleColumns.ticket && (
                      <td className="px-1.5 py-1 text-center whitespace-nowrap">
                        {asset.ticket_code ? (
                          <Link
                            href={`/dashboard/tickets`}
                            className="bg-green-50 dark:bg-green-900/10 text-green-800 dark:text-green-400 px-1.5 py-0.5 rounded text-[9px] font-black font-mono border border-green-100 dark:border-green-800"
                          >
                            {asset.ticket_code}
                          </Link>
                        ) : (
                          <span className="text-gray-300 dark:text-gray-700 text-[10px] font-black">-</span>
                        )}
                      </td>
                    )}
                    {visibleColumns.batch && (
                      <td className="px-1.5 py-1 text-left whitespace-nowrap">
                        {(asset.order_code || asset.batch_code) && asset.batch_id ? (
                          <div className="inline-flex items-center gap-0.5">
                            <Link
                              href={`/dashboard/finanzas/lote/${asset.batch_id}`}
                              className="bg-blue-50 dark:bg-blue-900/10 text-blue-800 dark:text-blue-400 px-1.5 py-0.5 rounded text-[9px] font-black font-mono border border-blue-100 dark:border-blue-800"
                              title={asset.order_code || asset.batch_code || ''}
                            >
                              {asset.order_code || asset.batch_code}
                            </Link>
                            {((asset.warehouse_code || section.code) === 'BOD-VAL' ||
                              (asset.warehouse_code || section.code) === 'BOD-REM') && (
                              <button
                                onClick={() =>
                                  openBatchPriceEditor(
                                    asset.batch_id!,
                                    asset.batch_code!,
                                    asset.warehouse_code || section.code || ''
                                  )
                                }
                                className="text-[10px] text-emerald-600 dark:text-emerald-400 p-0.5 bg-emerald-50 dark:bg-emerald-500/10 rounded"
                                title="Asignar costo/precio del lote"
                              >
                                💰
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-300 dark:text-gray-700 text-[10px] font-black">-</span>
                        )}
                      </td>
                    )}
                    {visibleColumns.box && (
                      <td className="px-1.5 py-1 text-center whitespace-nowrap">
                        {asset.box_number != null && Number(asset.box_number) > 0 ? (
                          <span className="bg-sky-50 dark:bg-sky-900/10 text-sky-800 dark:text-sky-400 px-1.5 py-0.5 rounded text-[9px] font-black font-mono border border-sky-100 dark:border-sky-800">
                            #{asset.box_number}
                          </span>
                        ) : asset.box_number === 0 ? (
                          <span className="bg-violet-50 dark:bg-violet-900/10 text-violet-700 dark:text-violet-400 px-1.5 py-0.5 rounded text-[9px] font-black border border-violet-100 dark:border-violet-800">
                            Ticket
                          </span>
                        ) : (
                          <span className="text-gray-300 dark:text-gray-700 text-[10px] font-black">-</span>
                        )}
                      </td>
                    )}
                    {visibleColumns.received && (
                      <td className="px-1.5 py-1 text-center whitespace-nowrap">
                        {asset.formattedReceivedDate ? (
                          <span
                            className="text-gray-700 dark:text-gray-200 text-[9px] font-black font-mono bg-gray-100 dark:bg-gray-800/50 px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700/50 uppercase"
                            title={asset.formattedReceivedDate}
                          >
                            {asset.formattedReceivedDate}
                          </span>
                        ) : (
                          <span className="text-gray-300 dark:text-gray-700 text-[10px] font-black">-</span>
                        )}
                      </td>
                    )}
                    {visibleColumns.transfer && (
                      <td className="px-1.5 py-1 text-center whitespace-nowrap">
                        {asset.formattedTransferDate ? (
                          <span
                            className="text-purple-800 dark:text-purple-300 text-[9px] font-black font-mono bg-purple-50 dark:bg-purple-900/10 px-1.5 py-0.5 rounded border border-purple-100 dark:border-purple-800 uppercase"
                            title={asset.formattedTransferDate}
                          >
                            {asset.formattedTransferDate}
                          </span>
                        ) : (
                          <span className="text-gray-300 dark:text-gray-700 text-[10px] font-black">-</span>
                        )}
                      </td>
                    )}
                    {isDestructionContext && visibleColumns.status && (
                      <td className="px-1.5 py-1 text-center whitespace-nowrap">
                        {asset.status === 'destroyed' || (asset.specifications as any)?.destroyed_at ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-rose-400 border border-rose-500/20">
                            Destruido
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-amber-400 border border-amber-500/20">
                            Pendiente
                          </span>
                        )}
                      </td>
                    )}
                    <td className="px-1.5 py-1 text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-0.5">
                        {(asset.warehouse_code || section.code) === 'BOD-REC' && (
                          <button
                            onClick={() => handleRemoveFromWarehouse(asset.id, asset.serial_number)}
                            className="p-0.5 text-rose-600 dark:text-rose-400 hover:text-rose-700 hover:bg-rose-500/10 rounded transition-colors disabled:opacity-50"
                            title="Eliminar de Bodega Recepción"
                            disabled={isRemovingAsset === asset.id}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {asset.batch_id ? (
                          <button
                            onClick={() => setBatchDetail({
                              id: asset.batch_id!,
                              code: asset.order_code || asset.batch_code,
                            })}
                            className="p-0.5 text-gray-900 dark:text-white hover:text-blue-500 hover:bg-blue-500/10 rounded transition-colors"
                            title="Ver Lote"
                          >
                            <Package className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span
                            className="p-0.5 text-surface-600 rounded"
                            title="Sin lote asociado"
                          >
                            <Package className="w-3.5 h-3.5" />
                          </span>
                        )}
                        <button
                          onClick={() => setLabelAsset(asset)}
                          className="p-0.5 text-gray-900 dark:text-white hover:text-green-500 hover:bg-green-500/10 rounded transition-colors"
                          title="Imprimir Etiqueta"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        {isDestructionContext && (asset.status === 'destroyed' || (asset.specifications as any)?.destroyed_at) && (
                          <button
                            onClick={() => {
                              const assetId = asset.id
                              window.open(`/api/inventario/bodega/destruction-certificate?assetId=${assetId}`, '_blank')
                            }}
                            className="p-0.5 text-gray-900 dark:text-white hover:text-rose-500 hover:bg-rose-500/10 rounded transition-colors"
                            title="Descargar Certificado de Destrucción"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </WarehouseTableScrollArea>
          <BodegaTablePagination
            sectionKey={section.key}
            filteredCount={filteredAssets.length}
            pageFrom={pageFrom}
            pageTo={pageTo}
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              if ((BODEGA_PAGE_SIZE_OPTIONS as readonly number[]).includes(size)) {
                setPageSize(size as BodegaPageSize)
              }
            }}
            safePage={safePage}
            totalPages={totalPages}
            onPageChange={(page) => setSectionPage(section.key, page)}
          />
        </div>
        )
      })}

      {/* Floating Action Bar for Selection */}
      {
        selectedAssetIds.size > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-gray-900 dark:bg-white border border-gray-800 dark:border-gray-200 shadow-2xl rounded-2xl px-6 py-3 flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-200">
            <div className="flex items-center gap-3 border-r border-gray-700 dark:border-gray-200 pr-4">
              <span className="bg-indigo-500 text-white dark:bg-indigo-600 dark:text-white font-mono font-bold px-2 py-1 rounded-lg">
                {selectedAssetIds.size}
              </span>
              <span className="text-gray-300 dark:text-gray-600 font-medium text-sm">Seleccionados</span>
            </div>
            <div className="flex gap-2 flex-wrap justify-end">
              <button
                onClick={() => setSelectedAssetIds(new Set())}
                className="px-3 py-2 text-gray-400 hover:text-white dark:text-gray-500 dark:hover:text-gray-900 transition-colors text-sm font-medium hover:bg-gray-800 dark:hover:bg-gray-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={() => void downloadSelectedExcel(selectedAssetObjects)}
                disabled={exportingSelectedExcel}
                className="bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all hover:scale-105 active:scale-95 flex items-center gap-2 disabled:opacity-50"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {exportingSelectedExcel ? 'Excel…' : 'Excel'}
              </button>
              <button
                onClick={openBulkCharacteristicsEditor}
                className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-lg shadow-cyan-900/20 transition-all hover:scale-105 active:scale-95 flex items-center gap-2"
                title="Color, F/C, R2, CPU, RAM, disco… en todos los seleccionados"
              >
                <ClipboardList className="w-4 h-4" />
                Características
              </button>
              <button
                onClick={openSelectedSalesPriceEditor}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-lg shadow-emerald-900/20 transition-all hover:scale-105 active:scale-95 flex items-center gap-2"
              >
                <CircleDollarSign className="w-4 h-4" />
                Precio venta
              </button>
              <button
                onClick={() => void sendSelectedToRepair()}
                disabled={sendingToRepair}
                className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-lg shadow-amber-900/20 transition-all hover:scale-105 active:scale-95 flex items-center gap-2 disabled:opacity-50"
                title="Mueve a BOD-REP y crea OS para Diagnóstico + Excel"
              >
                <Wrench className="w-4 h-4" />
                {sendingToRepair ? 'Enviando…' : 'Por Reparación'}
              </button>
              <button
                onClick={() => setMoveModalOpen(true)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-lg shadow-indigo-900/20 transition-all hover:scale-105 active:scale-95 flex items-center gap-2"
              >
                <Truck className="w-4 h-4" />
                Trasladar
              </button>

              {isDestructionContext && (
                <button
                  onClick={() => setDestructionDispatchModalOpen(true)}
                  className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-lg shadow-purple-900/20 transition-all hover:scale-105 active:scale-95 flex items-center gap-2"
                >
                  <Package className="w-4 h-4" />
                  Generar Salida
                </button>
              )}
            </div>
          </div>
        )
      }

      {
        selectedAsset && (
          <div className="fixed inset-0 z-50 flex items-start justify-center px-4 py-8">
            <div
              className="absolute inset-0 bg-black/80"
              onClick={closeModal}
            />
            <div className="relative z-10 w-full max-w-3xl rounded-3xl border border-gray-700 bg-[#0f1419] p-6 space-y-6 shadow-2xl">
              {/* Same asset detail modal content */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-surface-500">Serie</p>
                  <h3 className="text-2xl font-semibold text-white">
                    {selectedAsset.serial_number}
                  </h3>
                  <p className="text-xs text-surface-400">
                    {selectedAsset.manufacturer || 'Marca no registrada'} • {selectedAsset.model || 'Modelo no registrado'}
                  </p>
                  <p className="text-xs text-surface-400">
                    R2: {selectedAsset.inputClassifications?.r2Applicability || '—'}
                    {' · '}
                    Sanit.: {selectedAsset.inputClassifications?.dataSanitization || '—'}
                  </p>
                </div>
                <button
                  type="button"
                  className="rounded-full bg-white/5 p-2 text-surface-300 hover:text-white"
                  onClick={closeModal}
                  aria-label="Cerrar modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {/* Logica del modal existente se mantiene igual */}
              <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-2">
                {/* ... Contenido del modal ... */}
                {/* Reutilizando el lógica anterior para no romper el hilo */}
                <div>
                  <h4 className="text-sm font-semibold text-surface-300 mb-3">Órdenes de Taller</h4>
                  {historyLoading ? (
                    <p className="text-surface-400 text-sm">Cargando...</p>
                  ) : historyError ? (
                    <p className="text-amber-400 text-sm">{historyError}</p>
                  ) : workOrder ? (
                    <div className="text-white space-y-1">
                      <p className="text-sm">Estado: {workOrder.status}</p>
                      <p className="text-sm">Diagnóstico: {workOrder.diagnosis || '—'}</p>
                    </div>
                  ) : (
                    <p className="text-surface-400 text-sm">Sin órdenes de taller aún.</p>
                  )}
                  {!historyLoading && !historyError && Array.isArray(historyCache[selectedAsset.serial_number || '']?.history) && (
                    <div className="mt-3 space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-surface-500">Historial reciente</p>
                      {(historyCache[selectedAsset.serial_number || ''].history || []).slice(0, 8).map((h) => (
                        <div key={h.id} className="rounded-lg border border-surface-800 bg-surface-950/50 px-3 py-2">
                          <p className="text-xs text-white font-medium">
                            {h.accion} · {h.bodega}
                          </p>
                          <p className="text-[10px] text-surface-400 mt-0.5">
                            {h.fecha ? new Date(h.fecha).toLocaleString() : '—'} · {h.comentario}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="border-t border-surface-800 pt-4">
                  <h4 className="text-sm font-semibold text-surface-300 mb-3">Historial Auditoría</h4>
                  <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4 mb-4">
                    <p className="text-xs text-indigo-400 font-medium text-center">
                      Usa el buscador de la Bitácora Global para encontrar movimientos por número de serie. Próximamente integraremos una vista simplificada aquí.
                    </p>
                  </div>
                  {/* ... Render simplificado ... */}
                  <div className="space-y-2">
                    {auditHistory.map((h, i) => (
                      <p key={i} className="text-xs text-surface-400">{new Date(h.created_at).toLocaleDateString()}: {h.description}</p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div >
        )
      }

      {/* Edit Location Modal */}
      {
        (editingReception || bulkCharacteristicsOpen) && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center px-4 py-6">
            <div className="absolute inset-0 bg-black/80" onClick={closeReceptionEditor} />
            <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-700 bg-[#0f1419] p-6 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black text-white uppercase tracking-tight">
                    Características del equipo
                  </h3>
                  {bulkCharacteristicsOpen ? (
                    <p className="text-xs text-cyan-300/90 font-bold mt-1">
                      {selectedAssetIds.size} equipos seleccionados — solo los campos que completes se aplican a
                      todos
                    </p>
                  ) : editingReception ? (
                    <p className="text-xs text-surface-400 font-mono mt-1">
                      {editingReception.serial_number} · {editingReception.manufacturer}{' '}
                      {editingReception.model}
                    </p>
                  ) : null}
                </div>
                <button type="button" onClick={closeReceptionEditor} className="p-2 text-surface-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <FormLabel>Tipo de producto</FormLabel>
                {selectWithCustomOptions(
                  editAssetType,
                  PRODUCT_TYPE_OPTIONS,
                  'Laptop / Desktop / Servidor…',
                  setEditAssetType,
                  'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-bold uppercase tracking-wide'
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <FormLabel>Clasificación F (funcional)</FormLabel>
                  <select
                    value={editClassificationF}
                    onChange={(e) => setEditClassificationF(e.target.value)}
                    className="w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-bold"
                  >
                    <option value="">Seleccionar...</option>
                    {CLASSIFICATION_F_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <FormLabel>Clasificación C (cosmética)</FormLabel>
                  <select
                    value={editClassificationC}
                    onChange={(e) => setEditClassificationC(e.target.value)}
                    className="w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-bold"
                  >
                    <option value="">Seleccionar...</option>
                    {CLASSIFICATION_C_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <FormLabel>Color</FormLabel>
                <select
                  value={editColor}
                  onChange={(e) => setEditColor(e.target.value)}
                  className="w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-bold"
                >
                  <option value="">Seleccionar color...</option>
                  {COLOR_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <FormLabel>R2 Applicability</FormLabel>
                <select
                  value={editR2Applicability}
                  onChange={(e) => setEditR2Applicability(e.target.value)}
                  className="w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-bold"
                >
                  <option value="">Seleccionar...</option>
                  {R2_APPLICABILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <FormLabel>Data Sanitization</FormLabel>
                <select
                  value={editDataSanitization}
                  onChange={(e) => setEditDataSanitization(e.target.value)}
                  className="w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-bold"
                >
                  <option value="">Seleccionar...</option>
                  {DATA_SANITIZATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div className="border-t border-gray-800 pt-3 space-y-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-cyan-400">
                  Especificaciones técnicas
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <FormLabel>Marca CPU</FormLabel>
                    <select
                      value={editProcessorBrand}
                      onChange={(e) => setEditProcessorBrand(e.target.value)}
                      className="w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-bold"
                    >
                      <option value="">Intel / AMD…</option>
                      {PROCESSOR_BRAND_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      {editProcessorBrand &&
                      !PROCESSOR_BRAND_OPTIONS.includes(editProcessorBrand) ? (
                        <option value={editProcessorBrand}>{editProcessorBrand}</option>
                      ) : null}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <FormLabel>Familia CPU</FormLabel>
                    {selectWithCustomOptions(
                      editProcessorFamily,
                      processorFamilyOptions,
                      'Core i7, Ryzen 5…',
                      setEditProcessorFamily,
                      'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold'
                    )}
                  </div>
                  <div className="space-y-2">
                    <FormLabel>Generación</FormLabel>
                    {selectWithCustomOptions(
                      editProcessorGeneration,
                      processorGenerationOptions,
                      '11ª Gen, Ryzen 5000…',
                      setEditProcessorGeneration,
                      'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold'
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <FormLabel>Procesador (CPU)</FormLabel>
                  {selectWithCustomOptions(
                    editProcessor,
                    processorNameOptions,
                    'Seleccionar del catálogo…',
                    handleProcessorChange,
                    'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold'
                  )}
                </div>
                <div className="flex gap-2 items-end">
                  <div className="flex-1 space-y-2">
                    <FormLabel className="sr-only">Nuevo procesador</FormLabel>
                    <input
                      value={newProcessorDraft}
                      onChange={(e) => setNewProcessorDraft(e.target.value)}
                      placeholder="Nuevo CPU para guardar en lista…"
                      className="w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void addProcessorToCatalog()}
                    disabled={addingProcessor || !newProcessorDraft.trim()}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/10 px-3 py-2.5 text-[11px] font-black uppercase tracking-wide text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Agregar
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <FormLabel>Capacidad RAM</FormLabel>
                    {selectWithCustomOptions(
                      editRamCapacity,
                      RAM_CAPACITY_OPTIONS,
                      'Seleccionar…',
                      setEditRamCapacity,
                      'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold'
                    )}
                  </div>
                  <div className="space-y-2">
                    <FormLabel>Tipo RAM</FormLabel>
                    {selectWithCustomOptions(
                      editRamType,
                      RAM_TYPE_OPTIONS,
                      'DDR4 / DDR5…',
                      setEditRamType,
                      'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold'
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <FormLabel>Capacidad disco</FormLabel>
                    {selectWithCustomOptions(
                      editDiskCapacity,
                      DISK_CAPACITY_OPTIONS,
                      'Seleccionar…',
                      setEditDiskCapacity,
                      'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold'
                    )}
                  </div>
                  <div className="space-y-2">
                    <FormLabel>Tipo disco</FormLabel>
                    {selectWithCustomOptions(
                      editDiskType,
                      DISK_TYPE_OPTIONS,
                      'HDD / SSD / NVMe…',
                      setEditDiskType,
                      'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold'
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <FormLabel>Tamaño pantalla</FormLabel>
                    {selectWithCustomOptions(
                      editScreenSize,
                      SCREEN_SIZE_OPTIONS,
                      'Seleccionar…',
                      setEditScreenSize,
                      'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold'
                    )}
                  </div>
                  <div className="space-y-2">
                    <FormLabel>Tipo teclado</FormLabel>
                    {selectWithCustomOptions(
                      editKeyboardType,
                      KEYBOARD_TYPE_OPTIONS,
                      'US / ES / LATAM…',
                      setEditKeyboardType,
                      'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold'
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <FormLabel>Teclado (versión)</FormLabel>
                  {selectWithCustomOptions(
                    editKeyboardVersion,
                    KEYBOARD_VERSION_OPTIONS,
                    'Normal / Retroiluminado…',
                    setEditKeyboardVersion,
                    'w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm font-semibold'
                  )}
                </div>
                <div className="space-y-2">
                  <FormLabel>Notas / configuración</FormLabel>
                  <textarea
                    value={editReceptionNotes}
                    onChange={(e) => setEditReceptionNotes(e.target.value)}
                    rows={3}
                    placeholder="Texto libre o configuration del Excel"
                    className="w-full bg-[#1a2030] border border-gray-600 rounded-lg px-3 py-2.5 text-white text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeReceptionEditor}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-surface-700 text-surface-300 text-xs font-black uppercase tracking-widest"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void (bulkCharacteristicsOpen
                      ? saveBulkCharacteristics()
                      : saveReceptionFields())
                  }
                  disabled={savingReception || savingBulkCharacteristics}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-widest disabled:opacity-50"
                >
                  {savingReception || savingBulkCharacteristics
                    ? 'Guardando...'
                    : bulkCharacteristicsOpen
                      ? `Aplicar a ${selectedAssetIds.size}`
                      : 'Guardar'}
                </button>
              </div>
            </div>
          </div>
        )
      }

      {
        editingLocation && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div
              className="absolute inset-0 bg-black/80"
              onClick={closeLocationEditor}
            />
            <div className="relative z-10 w-full max-w-md rounded-2xl border border-gray-700 bg-[#0f1419] p-6 space-y-4 shadow-2xl">
              <h3 className="text-xl font-semibold text-white">Editar Ubicación</h3>
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="Ingresa la ubicación"
                className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-white"
              />
              <button onClick={saveLocation} className="bg-indigo-600 text-white px-4 py-2 rounded">Guardar</button>
            </div>
          </div>
        )
      }

      {editingPrice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/50" onClick={closePriceEditor} />
          <div className="relative bg-white dark:bg-[#1a1f2e] rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 p-6 w-full max-w-sm space-y-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              {editingPrice.field === 'cost_amount' ? 'Costo de compra' : 'Precio de venta'}
            </h3>
            <input
              type="number"
              min="0"
              step="0.01"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
              placeholder="Q 0.00"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closePriceEditor} className="px-4 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
                Cancelar
              </button>
              <button
                type="button"
                disabled={savingPrice}
                onClick={savePrice}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 text-white disabled:opacity-50"
              >
                {savingPrice ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedSalesPriceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/50" onClick={closeSelectedSalesPriceEditor} />
          <div className="relative bg-white dark:bg-[#1a1f2e] rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 p-6 w-full max-w-md space-y-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Precio de venta ({selectedAssetIds.size} equipos)
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Se aplicará el mismo monto a la columna <strong>P. Base</strong> de todos los equipos seleccionados.
            </p>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
              Precio de venta (Q)
              <input
                type="number"
                min="0"
                step="0.01"
                value={selectedSalesPrice}
                onChange={(e) => setSelectedSalesPrice(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white text-sm font-mono"
                placeholder="Ej. 2892.80"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void saveSelectedSalesPrice()
                  }
                }}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeSelectedSalesPriceEditor}
                className="px-4 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={savingSelectedSalesPrice}
                onClick={saveSelectedSalesPrice}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 text-white disabled:opacity-50"
              >
                {savingSelectedSalesPrice ? 'Guardando…' : 'Aplicar precio'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingBatchPrice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/50" onClick={closeBatchPriceEditor} />
          <div className="relative bg-white dark:bg-[#1a1f2e] rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 p-6 w-full max-w-md space-y-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Precio del lote {editingBatchPrice.batchCode}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Divide el total en partes iguales entre los equipos del lote en esta bodega.
              Si cada unidad tiene precio distinto, usa <strong>Costos compra</strong> (pegar Excel).
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBatchPriceKind('cost')}
                className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold border ${
                  batchPriceKind === 'cost'
                    ? 'bg-amber-100 border-amber-400 text-amber-900'
                    : 'border-gray-300 text-gray-600 dark:border-gray-600 dark:text-gray-300'
                }`}
              >
                Costo compra
              </button>
              <button
                type="button"
                onClick={() => setBatchPriceKind('sale')}
                className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold border ${
                  batchPriceKind === 'sale'
                    ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                    : 'border-gray-300 text-gray-600 dark:border-gray-600 dark:text-gray-300'
                }`}
              >
                Precio venta
              </button>
            </div>
            <input
              type="number"
              min="0"
              step="0.01"
              value={newBatchPrice}
              onChange={(e) => setNewBatchPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
              placeholder="Total del lote Q"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeBatchPriceEditor} className="px-4 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
                Cancelar
              </button>
              <button
                type="button"
                disabled={savingBatchPrice}
                onClick={saveBatchPrice}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 text-white disabled:opacity-50"
              >
                {savingBatchPrice ? 'Guardando…' : 'Distribuir'}
              </button>
            </div>
          </div>
        </div>
      )}

      {purchasePasteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setPurchasePasteOpen(false)} />
          <div className="relative bg-white dark:bg-[#1a1f2e] rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 p-6 w-full max-w-lg space-y-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Costos de compra (Excel)</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Pega columnas <strong>Serie</strong> y <strong>Costo</strong> (tab o coma). Una fila por equipo.
              El lote ya debe existir en recepción/bodega; esto solo carga el precio de compra c/u.
            </p>
            <textarea
              value={purchasePasteText}
              onChange={(e) => setPurchasePasteText(e.target.value)}
              rows={10}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white font-mono text-xs"
              placeholder={'CJQQ1T3\t375\nABC123\t550'}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPurchasePasteOpen(false)}
                className="px-4 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={savingPurchasePaste}
                onClick={savePurchasePaste}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 text-white disabled:opacity-50"
              >
                {savingPurchasePaste ? 'Guardando…' : 'Aplicar costos'}
              </button>
            </div>
          </div>
        </div>
      )}

      {
        labelAsset && (
          <ProductLabelModal
            asset={labelAsset}
            onClose={() => setLabelAsset(null)}
          />
        )
      }

      {
        batchDetail && (
          <BatchDetailModal
            batchId={batchDetail.id}
            batchCode={batchDetail.code}
            onClose={() => setBatchDetail(null)}
          />
        )
      }

      {projectBulkSection ? (
        <ProjectBulkDiagnosisModal
          open={Boolean(projectBulkSection)}
          onClose={() => setProjectBulkSection(null)}
          warehouseCode={projectBulkSection.code || 'BOD-REC'}
          warehouseName={projectBulkSection.name || 'Bodega Recepción'}
          assets={projectBulkSection.assets}
          initialProjectRef={
            columnFilters.project && columnFilters.project.size === 1
              ? Array.from(columnFilters.project)[0]
              : null
          }
          onSuccess={() => {
            setProjectBulkSection(null)
            window.location.reload()
          }}
        />
      ) : null}

      <MoveItemsModal
        isOpen={moveModalOpen}
        onClose={() => {
          setMoveModalOpen(false)
        }}
        selectedAssets={selectedAssetObjects}
        currentWarehouseCode={sections.length === 1 ? sections[0].code || undefined : undefined}
        onMoveSuccess={() => {
          setSelectedAssetIds(new Set())
          window.location.reload()
        }}
      />

      <DestructionModal
        isOpen={destructionModalOpen}
        onClose={() => setDestructionModalOpen(false)}
        selectedAssets={selectedAssetObjects.filter(a => a.status !== 'destroyed' && !(a.specifications as any)?.destroyed_at)}
        onSuccess={() => {
          setSelectedAssetIds(new Set())
          window.location.reload()
        }}
      />

      <DestructionDispatchModal
        isOpen={destructionDispatchModalOpen}
        onClose={() => setDestructionDispatchModalOpen(false)}
        selectedAssetIds={Array.from(selectedAssetIds)}
        selectedAssets={sections
          .flatMap(s => s.assets)
          .filter(a => selectedAssetIds.has(a.id))}
        onConfirm={() => {
          setDestructionDispatchModalOpen(false)
          setSelectedAssetIds(new Set())
          window.location.reload()
        }}
      />

    </div >
  )
}
