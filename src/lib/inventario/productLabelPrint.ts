import { formatDiskLabel, formatRamLabel, resolveAssetHardwareSpecs } from '@/lib/inventario/resolveAssetHardwareSpecs'
import {
  TSC_TE200_DPI,
  applyLabelLayoutToDocument,
  buildLabelPaperPrintCss,
  buildLabelPaperStageCss,
  buildLayerStyles,
  buildPrintableLayerStyles,
  defaultMarginsForPrinter,
  effectiveContentScaleFromLayout,
  labelIntrinsicColumnWidthMm,
  layoutToPaperSpec,
  loadLabelCalibrationProfile,
  resetTransform,
  sanitizeContentScale,
  sanitizeLabelPrintLayout,
  sanitizeMargins,
  sanitizeTransform,
  saveLabelCalibrationProfile,
  type LabelCalibrationProfileV2,
  type LabelContentTransform,
  type LabelPaperSpec,
  type LabelPrintLayout,
} from '@/lib/inventario/label-engine'

/** Impresión de etiqueta de producto: DYMO LabelWriter, TSC y hoja. */

export type ProductLabelPrinterId =
  | 'sheet'
  | 'dymo-30256'
  | 'dymo-30252'
  | 'tsc-50x25'
  | 'tsc-58x40'

export type ProductLabelAsset = {
  serial_number: string | null
  manufacturer: string | null
  model: string | null
  asset_type: string | null
  ticket_code?: string | null
  batch_code?: string | null
  specifications?: Record<string, unknown> | null
  inputClassifications?: { rec?: string; f?: string; c?: string }
  hardwareSpecs?: {
    processor?: string | null
    processor_generation?: string | null
    ram_capacity?: string | null
    ram_type?: string | null
    disk_capacity?: string | null
    disk_type?: string | null
  }
}

/** Etiquetas térmicas con alto fijo (TSC/DYMO): editor de posición + capas en iframe. */
export function profileUsesLabelPositionEditor(profile: ProductLabelPrinterProfile): boolean {
  return profile.heightMm != null && profile.id !== 'sheet'
}

function labelContentColumnWidthMm(profile: ProductLabelPrinterProfile): number {
  if (profile.printRotate90 === true) return profile.heightMm ?? 25
  return profile.widthMm
}

export type ProductLabelPrinterProfile = {
  id: ProductLabelPrinterId
  name: string
  /** Ancho físico de la etiqueta */
  widthMm: number
  /** Alto físico; null = altura automática (hoja) */
  heightMm: number | null
  pageSizeCss: string | null
  driverHint: string
  compact: boolean
  /** Gira el contenido 90° para alinear con el rollo TSC. */
  printRotate90?: boolean
  /** Separación antes del logo (borde del rollo / etiqueta anterior). */
  leadingGapMm?: number
}

export const PRODUCT_LABEL_PRINTERS: ProductLabelPrinterProfile[] = [
  {
    id: 'sheet',
    name: 'Hoja / impresora estándar',
    widthMm: 90,
    heightMm: null,
    pageSizeCss: null,
    driverHint: 'Use impresora de oficina o PDF. Escala 100%, sin márgenes.',
    compact: false,
  },
  {
    id: 'dymo-30256',
    name: 'DYMO LabelWriter 450 Turbo — rollo 30256 (59 × 102 mm)',
    widthMm: 59,
    heightMm: 102,
    pageSizeCss: '59mm 102mm',
    driverHint:
      'En el diálogo elija «DYMO LabelWriter 450 Turbo», rollo 30256 / Address. Escala 100%, márgenes ninguno.',
    compact: false,
  },
  {
    id: 'dymo-30252',
    name: 'DYMO LabelWriter — rollo 30252 (25 × 54 mm)',
    widthMm: 25,
    heightMm: 54,
    pageSizeCss: '25mm 54mm',
    driverHint: 'Rollo 30252 o equivalente. Contenido en modo compacto.',
    compact: true,
  },
  {
    id: 'tsc-50x25',
    name: 'TSC — 50 × 25 mm',
    widthMm: 50,
    heightMm: 25,
    pageSizeCss: '50mm 25mm',
    driverHint: 'TSC TE200 (USB). Papel 50×25 mm. Escala 100 %, sin márgenes.',
    compact: true,
    printRotate90: true,
    leadingGapMm: 3,
  },
  {
    id: 'tsc-58x40',
    name: 'TSC — 58 × 40 mm',
    widthMm: 58,
    heightMm: 40,
    pageSizeCss: '58mm 40mm',
    driverHint:
      'USB TSC: papel 58×40 mm en el driver. Escala 100%, sin márgenes. Modo compacto en vista previa.',
    compact: true,
  },
]

const STORAGE_KEY = 'itad-product-label-printer'

const LEGACY_TSC_100X50 = 'tsc-100x50'
const LEGACY_TSC_50X35 = 'tsc-50x35'

function resolveLabelPrinterId(id: string): ProductLabelPrinterId {
  if (id === LEGACY_TSC_100X50 || id === LEGACY_TSC_50X35) return 'tsc-50x25'
  return id as ProductLabelPrinterId
}

export function getProductLabelPrinterProfile(
  id: ProductLabelPrinterId | typeof LEGACY_TSC_100X50 | typeof LEGACY_TSC_50X35
): ProductLabelPrinterProfile {
  const resolved = resolveLabelPrinterId(id)
  return PRODUCT_LABEL_PRINTERS.find((p) => p.id === resolved) ?? PRODUCT_LABEL_PRINTERS[0]
}

function resolveDefaultLabelPrinter(): ProductLabelPrinterId {
  const fromEnv = process.env.NEXT_PUBLIC_DEFAULT_LABEL_PRINTER
  if (fromEnv && PRODUCT_LABEL_PRINTERS.some((p) => p.id === fromEnv)) {
    return fromEnv as ProductLabelPrinterId
  }
  return 'tsc-50x25'
}

const DEFAULT_LABEL_PRINTER = resolveDefaultLabelPrinter()

export function loadProductLabelPrinterPreference(): ProductLabelPrinterId {
  if (typeof window === 'undefined') return DEFAULT_LABEL_PRINTER
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (raw === LEGACY_TSC_100X50 || raw === LEGACY_TSC_50X35) {
    saveProductLabelPrinterPreference('tsc-50x25')
    return 'tsc-50x25'
  }
  if (raw && PRODUCT_LABEL_PRINTERS.some((p) => p.id === raw)) {
    return raw as ProductLabelPrinterId
  }
  return DEFAULT_LABEL_PRINTER
}

/** TSC / Chrome: ancho 4″ (horizontal) × alto 2″ (vertical) = rollo 100×50 mm. */
export const TSC_4X2_ORIENTATION_HINT =
  'Papel 50×25 mm en el driver TSC. El ERP rota la etiqueta 90° para el sentido del rollo.'

/** Pasos rápidos para TSC conectada por USB (impresión vía navegador). */
export const TSC_USB_PRINT_CHECKLIST = [
  'Instale el driver TSC desde el sitio del fabricante o Windows Update.',
  'Conecte USB, encienda la impresora y verifique que aparezca en Configuración → Impresoras.',
  'Rollo 50×25 mm — perfil «TSC — 50 × 25 mm» en el ERP.',
  'Bodega → equipo → Etiqueta de producto → Imprimir.',
  'En Chrome elija exactamente la impresora con USB (en muchos equipos: «TSC TE200», no «TSC T-200» ni «TSC TE200 #2»).',
  'En el diálogo: escala 100 %, márgenes «ninguno», papel 50×25 mm.',
  'Si aparece «Guardar impresión como» (.prn): impresora con puerto FILE o predeterminada incorrecta — use TSC TE200 (USB) y como predeterminada en Windows.',
] as const

/** Resumen corto para la ventana de impresión (sin repetir checklist). */
export function labelPrintChromeSummary(
  printerId: ProductLabelPrinterId | 'test'
): { profileName: string; paper: string; wrongProfileNote?: string } {
  if (printerId === 'test') {
    return { profileName: 'Prueba TSC', paper: '50×25 mm' }
  }
  const profile = getProductLabelPrinterProfile(printerId)
  const paper =
    profile.id === 'tsc-50x25'
      ? '50×25 mm'
      : profile.id === 'tsc-58x40'
        ? '58×40 mm'
        : profile.heightMm
          ? `${profile.widthMm}×${profile.heightMm} mm`
          : 'Según impresora de oficina'
  const wrongProfileNote =
    profile.id === 'tsc-58x40'
      ? 'Si su rollo no es 58×40, elija «TSC — 50 × 25 mm» en bodega.'
      : undefined
  return { profileName: profile.name, paper, wrongProfileNote }
}

/** localStorage: sessionStorage no se comparte entre la pestaña de bodega y la ventana nueva. */
export const LABEL_PRINT_SESSION_KEY = 'itad-label-print-v1'

export type LabelPrintSessionPayload =
  | {
      mode: 'asset'
      printerId: ProductLabelPrinterId
      asset: ProductLabelAsset & { specifications?: Record<string, unknown> | null }
    }
  | { mode: 'test' }

export function saveProductLabelPrinterPreference(id: ProductLabelPrinterId) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, id)
}

/** Chrome/Edge en Windows ignora a menudo mm; pulgadas + tamaño fijo en body mejoran TSC. */
function contentColumnWidthForLayout(
  layout: LabelPrintLayout,
  profile: ProductLabelPrinterProfile,
  _paper: LabelPaperSpec
): number {
  return labelIntrinsicColumnWidthMm(layout, profile)
}

function buildThermalPrintPageCss(
  profile: ProductLabelPrinterProfile,
  paperOverride?: LabelPaperSpec,
  layout?: LabelPrintLayout
): string {
  if (!profile.heightMm || profile.id === 'sheet') {
    const page =
      paperOverride != null
        ? `${paperOverride.widthMm}mm ${paperOverride.heightMm}mm`
        : profile.pageSizeCss
    return page ? `@page { size: ${page}; margin: 0; }` : '@page { margin: 8mm; }'
  }

  const paperSpec: LabelPaperSpec =
    paperOverride ??
    ({
      widthMm: profile.widthMm,
      heightMm: profile.heightMm ?? 25,
      dpi: TSC_TE200_DPI,
    } as LabelPaperSpec)

  const pageSize = `${paperSpec.widthMm}mm ${paperSpec.heightMm}mm`
  const printWidth = `${paperSpec.widthMm}mm`
  const printHeight = `${paperSpec.heightMm}mm`

  const useLabelStage = profileUsesLabelPositionEditor(profile)
  const contentCol =
    layout != null
      ? contentColumnWidthForLayout(layout, profile, paperSpec)
      : labelIntrinsicColumnWidthMm(
          { naturalContentWidthMm: 0 },
          profile
        )
  const rotateStageCss = useLabelStage
    ? buildLabelPaperPrintCss(paperSpec, {
        leadingGapMm: profile.leadingGapMm,
        contentColumnWidthMm: contentCol,
      })
    : ''

  const labelPlainCss = useLabelStage
    ? ''
    : `
      .label {
        width: ${printWidth} !important;
        height: ${printHeight} !important;
        min-height: ${printHeight} !important;
        max-width: ${printWidth} !important;
        overflow: hidden;
        border-color: transparent !important;
      }`

  const singleLabelPage = useLabelStage
    ? `
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      width: ${printWidth} !important;
      height: ${printHeight} !important;
      max-width: ${printWidth} !important;
      max-height: ${printHeight} !important;
      overflow: hidden !important;
    }
    body * {
      page-break-before: avoid;
      page-break-after: avoid;
      page-break-inside: avoid;
    }`
      : ''

  return `@page { size: ${pageSize}; margin: 0; }
    ${singleLabelPage}
    @media print {
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: ${printWidth};
        height: ${printHeight};
        overflow: hidden;
      }
      ${rotateStageCss}
      ${labelPlainCss}
    }`
}

function buildTscRotateStageScreenCss(
  profile: ProductLabelPrinterProfile,
  paperOverride?: LabelPaperSpec,
  layout?: LabelPrintLayout
): string {
  if (!profile.heightMm) return ''
  const paper: LabelPaperSpec =
    paperOverride ??
    ({
      widthMm: profile.widthMm,
      heightMm: profile.heightMm,
      dpi: TSC_TE200_DPI,
    } as LabelPaperSpec)
  const contentCol =
    layout != null
      ? contentColumnWidthForLayout(layout, profile, paper)
      : labelIntrinsicColumnWidthMm({ naturalContentWidthMm: 0 }, profile)
  return buildLabelPaperStageCss(paper, {
    leadingGapMm: profile.leadingGapMm,
    contentColumnWidthMm: contentCol,
  })
}

/** Transformación WYSIWYG (misma en preview iframe e impresión). */
export type LabelPrintCalibration = LabelContentTransform

export function profileBaseRotationDeg(profile: ProductLabelPrinterProfile): number {
  return profile.printRotate90 === true ? 90 : 0
}

export function labelPrintDefaultsForProfile(profile: ProductLabelPrinterProfile) {
  return {
    baseRotationDeg: profileBaseRotationDeg(profile),
    paperWidthMm: profile.widthMm,
    paperHeightMm: profile.heightMm ?? 25,
    dpi: TSC_TE200_DPI,
  }
}

export function loadLabelPrintLayout(printerId: ProductLabelPrinterId): LabelPrintLayout {
  const profile = getProductLabelPrinterProfile(printerId)
  const defaults = labelPrintDefaultsForProfile(profile)
  const loaded = loadLabelCalibrationProfile(printerId, defaults)
  return sanitizeLabelPrintLayout(printerId, {
    paperWidthMm: loaded.paperWidthMm,
    paperHeightMm: loaded.paperHeightMm,
    dpi: loaded.dpi,
    paperOrientation: loaded.paperOrientation,
    paperPresetId: loaded.paperPresetId,
    marginsMm: loaded.marginsMm ?? defaultMarginsForPrinter(printerId),
    transform: loaded.transform,
    contentScale: loaded.contentScale,
    contentWidthMm: loaded.contentWidthMm,
    contentHeightMm: loaded.contentHeightMm,
    lockAspectRatio: loaded.lockAspectRatio,
    naturalContentWidthMm: loaded.naturalContentWidthMm,
    naturalContentHeightMm: loaded.naturalContentHeightMm,
    workspacePaddingMm: loaded.workspacePaddingMm,
    workspaceWidthMm: loaded.workspaceWidthMm,
    workspaceHeightMm: loaded.workspaceHeightMm,
    confirmedPaperWidthMm: loaded.confirmedPaperWidthMm,
    confirmedPaperHeightMm: loaded.confirmedPaperHeightMm,
    paperFormatConfirmed: loaded.paperFormatConfirmed,
  }).layout
}

export function loadLabelPrintCalibration(printerId: ProductLabelPrinterId): LabelPrintCalibration {
  return loadLabelPrintLayout(printerId).transform
}

export function loadLabelPrintCalibrationProfile(
  printerId: ProductLabelPrinterId
): LabelCalibrationProfileV2 {
  const profile = getProductLabelPrinterProfile(printerId)
  return loadLabelCalibrationProfile(printerId, labelPrintDefaultsForProfile(profile))
}

export function saveLabelPrintLayout(printerId: ProductLabelPrinterId, layout: LabelPrintLayout) {
  const profile = getProductLabelPrinterProfile(printerId)
  const defaults = labelPrintDefaultsForProfile(profile)
  const { layout: safe } = sanitizeLabelPrintLayout(printerId, layout)
  const current = loadLabelCalibrationProfile(printerId, defaults)
  saveLabelCalibrationProfile({
    ...current,
    paperWidthMm: safe.paperWidthMm,
    paperHeightMm: safe.paperHeightMm,
    dpi: safe.dpi,
    paperOrientation: safe.paperOrientation,
    paperPresetId: safe.paperPresetId,
    transform: safe.transform,
    marginsMm: safe.marginsMm,
    contentScale: safe.contentScale,
    contentWidthMm: safe.contentWidthMm,
    contentHeightMm: safe.contentHeightMm,
    lockAspectRatio: safe.lockAspectRatio,
    naturalContentWidthMm: safe.naturalContentWidthMm,
    naturalContentHeightMm: safe.naturalContentHeightMm,
    workspacePaddingMm: safe.workspacePaddingMm,
    workspaceWidthMm: safe.workspaceWidthMm,
    workspaceHeightMm: safe.workspaceHeightMm,
    confirmedPaperWidthMm: safe.confirmedPaperWidthMm,
    confirmedPaperHeightMm: safe.confirmedPaperHeightMm,
    paperFormatConfirmed: safe.paperFormatConfirmed,
  })
}

export function saveLabelPrintCalibration(
  printerId: ProductLabelPrinterId,
  transform: LabelPrintCalibration
) {
  const current = loadLabelPrintLayout(printerId)
  saveLabelPrintLayout(printerId, { ...current, transform })
}

export function labelPaperAttributes(spec: LabelPaperSpec): string {
  return `class="label-paper" data-paper-width-mm="${spec.widthMm}" data-paper-height-mm="${spec.heightMm}" data-paper-dpi="${spec.dpi}"`
}

function labelStageOpen(
  profile: ProductLabelPrinterProfile,
  layout: LabelPrintLayout
): string {
  const paper = layoutToPaperSpec(layout)
  const scale = effectiveContentScaleFromLayout(layout)
  const layers = buildLayerStyles(layout.transform, scale)
  const printable = buildPrintableLayerStyles(paper, layout.marginsMm)
  return `<div ${labelPaperAttributes(paper)}><div class="label-printable label-printable-area" data-testid="label-printable-area" style="left:${printable.left};top:${printable.top};width:${printable.width};height:${printable.height}"></div><div class="label-position" data-testid="label-position" style="left:${layers.positionLeft};top:${layers.positionTop};transform:${layers.positionTransform}"><div class="label-content-scale label-content-size" data-testid="label-content-size" style="transform:${layers.scaleTransform};transform-origin:center center"><div class="label-content-rotate label-rotation" data-testid="label-rotation" style="transform:${layers.rotateTransform};transform-origin:center center">`
}

function labelStageClose(): string {
  return '</div></div></div></div>'
}

/** Aplica montaje en `.label-paper` (motor unificado). */
export function applyLabelLayoutInStage(
  doc: Document | null | undefined,
  layout: LabelPrintLayout | Partial<LabelPrintLayout>,
  printerId?: ProductLabelPrinterId
) {
  if (!doc) return null
  return applyLabelLayoutToDocument(doc, layout as LabelPrintLayout, printerId)
}

/** @deprecated Usar applyLabelLayoutInStage */
export function fitTscRotatedLabelInStage(doc: Document | null | undefined) {
  applyLabelLayoutInStage(doc, loadLabelPrintLayout('tsc-50x25'))
}

function thermalLabelSizeCss(profile: ProductLabelPrinterProfile): {
  width: string
  height: string
  fixed: boolean
} {
  if (!profile.heightMm || profile.id === 'sheet') {
    return { width: '100%', height: 'auto', fixed: false }
  }
  return {
    width: `${profile.widthMm}mm`,
    height: `${profile.heightMm}mm`,
    fixed: true,
  }
}

export function labelPrintStorageKey(jobId: string): string {
  return `${LABEL_PRINT_SESSION_KEY}:${jobId}`
}

export function readLabelPrintPayload(jobId: string | null | undefined): (LabelPrintSessionPayload & {
  savedAt?: number
}) | null {
  if (typeof window === 'undefined') return null
  const keys = [
    jobId ? labelPrintStorageKey(jobId) : null,
    LABEL_PRINT_SESSION_KEY,
  ].filter((k): k is string => Boolean(k))
  for (const key of keys) {
    const raw = window.localStorage.getItem(key)
    if (!raw) continue
    try {
      const parsed = JSON.parse(raw) as LabelPrintSessionPayload & { savedAt?: number }
      if (parsed.savedAt && Date.now() - parsed.savedAt > 15 * 60 * 1000) return null
      return parsed
    } catch {
      continue
    }
  }
  return null
}

export function openLabelPrintSession(payload: LabelPrintSessionPayload): boolean {
  if (typeof window === 'undefined') return false
  const jobId =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `job-${Date.now()}`
  const envelope = JSON.stringify({ ...payload, savedAt: Date.now() })
  try {
    window.localStorage.setItem(LABEL_PRINT_SESSION_KEY, envelope)
    window.localStorage.setItem(labelPrintStorageKey(jobId), envelope)
  } catch {
    window.alert('No se pudo preparar la etiqueta para imprimir.')
    return false
  }
  const path = `/dashboard/inventario/bodega/etiqueta-imprimir?id=${encodeURIComponent(jobId)}`
  const printWindow = window.open(path, '_blank', 'noopener,noreferrer,width=540,height=560')
  if (!printWindow) {
    window.alert('Permita ventanas emergentes para imprimir la etiqueta.')
    return false
  }
  printWindow.focus()
  return true
}

/** @deprecated Usar openLabelPrintSession — misma URL del ERP, no blob: */
export function printHtmlInLabelWindow(html: string) {
  if (typeof window === 'undefined') return false
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const printWindow = window.open(url, '_blank', 'noopener,noreferrer,width=540,height=520')
  if (!printWindow) {
    URL.revokeObjectURL(url)
    window.alert('Permita ventanas emergentes para imprimir la etiqueta.')
    return false
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 120_000)
  printWindow.focus()
  return true
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function truncate(value: string, max: number) {
  if (value.length <= max) return value
  return `${value.slice(0, max - 1)}…`
}

export function buildProductLabelPrintDocument(input: {
  asset: ProductLabelAsset
  barcodeAbsoluteUrl: string
  brandLogoSrc: string
  printerId: ProductLabelPrinterId
  layout?: LabelPrintLayout
}): string {
  const profile = getProductLabelPrinterProfile(input.printerId)
  const layout = input.layout ?? loadLabelPrintLayout(input.printerId)
  const printPaper = layoutToPaperSpec(layout)
  const asset = input.asset
  const classifications = asset.inputClassifications || {}
  const specs = resolveAssetHardwareSpecs({
    ...(asset.specifications ?? {}),
    hardware_specs: asset.hardwareSpecs,
  })
  const compact = profile.compact
  const diskLabel = formatDiskLabel(specs)

  const manufacturer = escapeHtml(asset.manufacturer || 'N/A')
  const model = escapeHtml(truncate(asset.model || 'N/A', compact ? 28 : 80))
  const assetType = escapeHtml(asset.asset_type || 'N/A')
  const ticket = escapeHtml(asset.ticket_code || 'N/A')
  const serial =
    asset.serial_number && compact
      ? escapeHtml(truncate(asset.serial_number, 20))
      : escapeHtml(asset.serial_number || '—')

  const pageRule = buildThermalPrintPageCss(profile, printPaper, layout)
  const thermal = thermalLabelSizeCss(profile)
  const rotate90 = profile.printRotate90 === true
  const useLabelStage = profileUsesLabelPositionEditor(profile)

  const labelWidth = thermal.fixed ? thermal.width : '100%'
  const labelHeight = thermal.fixed ? thermal.height : 'auto'
  const labelMaxWidth = thermal.fixed ? undefined : '90mm'

  const tight = compact && profile.heightMm !== null && profile.heightMm <= 25
  const fontBase = tight ? 5 : compact ? 6 : 9
  const fontSm = tight ? 4 : compact ? 5 : 7
  const fontVal = tight ? 5 : compact ? 6 : 8
  const logoH = tight ? 10 : compact ? 14 : 22
  const barcodeH = tight ? 16 : compact ? 22 : 36
  const labelPad = tight ? 1 : compact ? 2 : 4

  const classifHtml = [
    classifications.rec ? `<span class="classification">REC:${escapeHtml(classifications.rec)}</span>` : '',
    classifications.f ? `<span class="classification">F:${escapeHtml(classifications.f)}</span>` : '',
    classifications.c ? `<span class="classification">C:${escapeHtml(classifications.c)}</span>` : '',
  ]
    .filter(Boolean)
    .join('')

  const ramLabel = formatRamLabel(specs)
  const specParts: string[] = [
    `RAM ${escapeHtml(ramLabel || '—')}`,
    `Disco NVM ${escapeHtml(diskLabel || '—')}`,
  ]
  if (specs.processor && !compact) {
    specParts.push(`CPU ${escapeHtml(truncate(specs.processor, 40))}`)
  } else if (specs.processor && compact) {
    specParts.push(`CPU ${escapeHtml(truncate(specs.processor, 18))}`)
  }

  const specsHtml = specParts.map((s) => `<span class="spec">${s}</span>`).join('')
  const showSpecsBlock = specParts.length > 0

  const gridCols = compact ? '1fr' : '1fr 1fr'

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Etiqueta Techcorp</title>
  <style>
    ${pageRule}
    ${useLabelStage ? buildTscRotateStageScreenCss(profile, printPaper, layout) : ''}
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      margin: 0;
      padding: 0;
      background: white;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .label {
      border: ${compact ? '0.5px' : '1px'} solid #000;
      padding: ${labelPad}px;
      ${useLabelStage ? '' : `width: ${labelWidth};`}
      ${labelMaxWidth && !useLabelStage ? `max-width: ${labelMaxWidth};` : ''}
      ${useLabelStage ? '' : `height: ${thermal.fixed ? labelHeight : 'auto'};`}
      ${useLabelStage ? '' : `min-height: ${thermal.fixed ? labelHeight : 'auto'};`}
      ${useLabelStage ? '' : `max-height: ${thermal.fixed ? labelHeight : 'none'};`}
      overflow: ${thermal.fixed ? 'hidden' : 'visible'};
      font-size: ${fontBase}px;
    }
    ${
      useLabelStage
        ? ''
        : `@media print {
      .label {
        width: ${thermal.fixed ? labelWidth : '100%'} !important;
        height: ${thermal.fixed ? labelHeight : 'auto'} !important;
        max-height: ${thermal.fixed ? labelHeight : 'none'} !important;
        overflow: hidden !important;
        page-break-after: avoid;
        page-break-inside: avoid;
      }
    }`
    }
    .brand-row {
      text-align: center;
      margin-bottom: 2px;
      padding-bottom: 2px;
      border-bottom: 0.5px solid #ccc;
    }
    .brand-logo {
      height: ${logoH}px;
      width: auto;
      max-width: 90%;
      object-fit: contain;
    }
    .header-info {
      display: flex;
      justify-content: space-between;
      font-size: ${fontSm}px;
      border-bottom: 0.5px solid #ccc;
      padding: 1px 0;
      margin-bottom: 2px;
    }
    .header-item { flex: 1; text-align: center; }
    .header-item .muted { color: #666; font-size: ${fontSm}px; }
    .header-item .val { font-weight: bold; }
    .barcode-row {
      text-align: center;
      margin-bottom: 2px;
    }
    .barcode-row .sn-title {
      font-weight: bold;
      font-size: ${fontSm}px;
      text-transform: uppercase;
    }
    .barcode-row img {
      display: block;
      margin: 0 auto;
      max-width: 100%;
      height: ${barcodeH}px;
      object-fit: contain;
    }
    .serial-text {
      font-family: monospace;
      font-size: ${fontSm}px;
      font-weight: bold;
      margin-top: 1px;
    }
    .data-grid {
      display: grid;
      grid-template-columns: ${gridCols};
      gap: 2px;
    }
    .label-title {
      font-weight: bold;
      font-size: ${fontSm}px;
      text-transform: uppercase;
      color: #333;
    }
    .label-value {
      font-size: ${fontVal}px;
      font-weight: bold;
      line-height: 1.1;
      word-break: break-word;
    }
    .classifications, .specifications-list {
      display: flex;
      flex-wrap: wrap;
      gap: 1px;
    }
    .classification {
      background: #e3f2fd;
      border: 0.5px solid #1976d2;
      padding: 0 2px;
      font-size: ${fontSm}px;
      font-weight: bold;
      border-radius: 1px;
    }
    .spec {
      background: #f3e5f5;
      border: 0.5px solid #7b1fa2;
      padding: 0 2px;
      font-size: ${fontSm}px;
      font-weight: bold;
      border-radius: 1px;
    }
    .specs-block { margin-top: 2px; }
  </style>
</head>
<body>
  ${useLabelStage ? labelStageOpen(profile, layout) : ''}
  <div class="label">
    <div class="brand-row${rotate90 ? ' brand-row--feed-edge' : ''}">
      <img src="${input.brandLogoSrc}" alt="Techcorp TC" class="brand-logo" />
    </div>
    <div class="header-info" style="justify-content: center;">
      <div class="header-item" style="flex: none; min-width: 100%;">
        <div class="muted">Ticket</div>
        <div class="val">${ticket}</div>
      </div>
    </div>
    <div class="barcode-row">
      <div class="sn-title">S/N</div>
      <img src="${input.barcodeAbsoluteUrl}" alt="Barcode" />
      <div class="serial-text">${serial}</div>
    </div>
    <div class="data-grid">
      <div>
        <div class="label-title">Marca</div>
        <div class="label-value">${manufacturer}</div>
      </div>
      ${
        compact
          ? `<div>
        <div class="label-title">Modelo · Tipo</div>
        <div class="label-value">${model} · ${assetType}</div>
      </div>`
          : `<div>
        <div class="label-title">Modelo</div>
        <div class="label-value">${model}</div>
      </div>
      <div>
        <div class="label-title">Tipo</div>
        <div class="label-value">${assetType}</div>
      </div>
      ${
        classifHtml
          ? `<div>
        <div class="label-title">Clasificación</div>
        <div class="classifications">${classifHtml}</div>
      </div>`
          : ''
      }`
      }
      ${
        compact && classifHtml
          ? `<div>
        <div class="label-title">Clasif.</div>
        <div class="classifications">${classifHtml}</div>
      </div>`
          : ''
      }
      ${
        showSpecsBlock
          ? `<div class="specs-block" style="grid-column: 1 / -1;">
        <div class="label-title">${compact ? 'Specs' : 'Especificaciones'}</div>
        <div class="specifications-list">${specsHtml}</div>
      </div>`
          : ''
      }
    </div>
  </div>
  ${useLabelStage ? labelStageClose() : ''}
</body>
</html>`
}

/** Ancho de vista previa en pantalla (px) ~ mm × 3.78 */
export function labelPreviewWidthPx(profile: ProductLabelPrinterProfile): number {
  if (profile.id === 'sheet') return 360
  return Math.round(profile.widthMm * 3.78)
}

export function labelPreviewHeightPx(profile: ProductLabelPrinterProfile): number | undefined {
  if (profile.heightMm) return Math.round(profile.heightMm * 3.78)
  return undefined
}

/** Etiqueta mínima para probar TSC TE-200 por USB. */
export function buildTscTestPrintDocument(input: {
  barcodeAbsoluteUrl: string
  brandLogoSrc?: string
  layout?: LabelPrintLayout
}): string {
  const profile = getProductLabelPrinterProfile('tsc-50x25')
  const layout = input.layout ?? loadLabelPrintLayout('tsc-50x25')
  const printPaper = layoutToPaperSpec(layout)
  const pageRule = buildThermalPrintPageCss(profile, printPaper, layout)
  const stamped = new Date().toLocaleString('es-GT', { dateStyle: 'short', timeStyle: 'medium' })
  const logo = input.brandLogoSrc ? escapeHtml(input.brandLogoSrc) : ''

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Prueba TSC TE-200</title>
  <style>
    ${pageRule}
    ${buildTscRotateStageScreenCss(profile, printPaper, layout)}
  </style>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Arial, Helvetica, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .label {
      padding: 3mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      border: 1px dashed #999;
    }
    @media print { .label { border: none; } }
    h1 { font-size: 14px; margin: 0 0 4px; letter-spacing: 0.05em; }
    .model { font-size: 11px; font-weight: bold; color: #333; }
    .ok { font-size: 10px; color: #0a0; margin: 4px 0; }
    img.barcode { max-width: 90%; height: 36px; object-fit: contain; margin: 4px 0; }
    .mono { font-family: monospace; font-size: 10px; font-weight: bold; }
    .meta { font-size: 8px; color: #666; margin-top: 6px; }
    img.logo { max-height: 10mm; margin-bottom: 4px; }
  </style>
</head>
<body>
  ${labelStageOpen(profile, layout)}
  <div class="label">
    ${logo ? `<img class="logo" src="${logo}" alt="Logo" />` : ''}
    <h1>PRUEBA TSC</h1>
    <p class="model">TE-200 · 50×25 mm</p>
    <p class="ok">Si lee esto, la impresora responde.</p>
    <img class="barcode" src="${escapeHtml(input.barcodeAbsoluteUrl)}" alt="Código de barras" />
    <p class="mono">TEST-TSC-TE200</p>
    <p class="meta">ITAD ERP · ${escapeHtml(stamped)}</p>
  </div>
  ${labelStageClose()}
</body>
</html>`
}

export function openTscTestPrintWindow() {
  openLabelPrintSession({ mode: 'test' })
}