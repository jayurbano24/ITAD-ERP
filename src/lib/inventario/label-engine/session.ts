import { defaultMarginsForPrinter, sanitizeContentScale, sanitizeMargins, zeroMargins } from './layout'
import {
  applyOrientation,
  LABEL_PAPER_PRESETS,
  orientationFromDimensions,
  presetById,
} from './paperPresets'
import { paperCompatibilityWarning, validatePaperForPrinter } from './printerPaperPolicy'
import { resetTransform, roundMm, sanitizeTransform } from './geometry'
import {
  DEFAULT_WORKSPACE_PADDING_MM,
  defaultWorkspacePadding,
  sanitizeWorkspacePadding,
  workspaceSizeMm,
} from './workspace'
import type {
  LabelContentSizeMm,
  LabelContentTransform,
  LabelPaperOrientation,
  LabelPaperPresetId,
  LabelPaperSpec,
  LabelPrintLayout,
  LabelPrintMarginsMm,
} from './types'
import { TSC_TE200_DPI } from './types'

/** Mínimos orientativos (Code 128 legible en térmica; no sustituye validación física). */
export const BARCODE_MIN_WIDTH_MM = 14
export const BARCODE_MIN_HEIGHT_MM = 6

export function layoutToPaperSpec(layout: LabelPrintLayout): LabelPaperSpec {
  return {
    widthMm: layout.paperWidthMm,
    heightMm: layout.paperHeightMm,
    dpi: layout.dpi,
  }
}

/** Ancho CSS del bloque `.label` (pre-escala), independiente del papel en edición. */
export function labelIntrinsicColumnWidthMm(
  layout: Pick<LabelPrintLayout, 'naturalContentWidthMm'>,
  profile: { printRotate90?: boolean; widthMm: number; heightMm?: number | null }
): number {
  if (layout.naturalContentWidthMm > 0.5) return roundMm(layout.naturalContentWidthMm)
  if (profile.printRotate90 === true) return profile.heightMm ?? 25
  return profile.widthMm
}

export function effectiveContentScaleFromLayout(layout: LabelPrintLayout): number {
  const naturalW = layout.naturalContentWidthMm
  if (naturalW && naturalW > 0.5 && layout.contentWidthMm > 0.5) {
    return sanitizeContentScale(layout.contentWidthMm / naturalW)
  }
  return sanitizeContentScale(layout.contentScale)
}

export function contentRenderSizeMm(
  layout: LabelPrintLayout,
  measured?: LabelContentSizeMm
): LabelContentSizeMm {
  const naturalW = layout.naturalContentWidthMm || measured?.widthMm || 25
  const naturalH = layout.naturalContentHeightMm || measured?.heightMm || 40
  const scale = effectiveContentScaleFromLayout(layout)
  let w = naturalW * scale
  let h = naturalH * scale
  if (layout.lockAspectRatio) {
    w = naturalW * scale
    h = naturalH * scale
  } else if (layout.contentWidthMm > 0.5 && layout.contentHeightMm > 0.5) {
    w = layout.contentWidthMm
    h = layout.contentHeightMm
  }
  return { widthMm: roundMm(w), heightMm: roundMm(h) }
}

export function syncContentDimensionsFromScale(
  layout: LabelPrintLayout,
  scale: number
): Pick<LabelPrintLayout, 'contentScale' | 'contentWidthMm' | 'contentHeightMm'> {
  const s = sanitizeContentScale(scale)
  const nw = layout.naturalContentWidthMm
  const nh = layout.naturalContentHeightMm
  if (nw && nh) {
    return {
      contentScale: s,
      contentWidthMm: roundMm(nw * s),
      contentHeightMm: roundMm(nh * s),
    }
  }
  return { contentScale: s, contentWidthMm: layout.contentWidthMm, contentHeightMm: layout.contentHeightMm }
}

export function syncScaleFromContentWidth(
  layout: LabelPrintLayout,
  widthMm: number
): Pick<LabelPrintLayout, 'contentScale' | 'contentWidthMm' | 'contentHeightMm'> {
  const nw = layout.naturalContentWidthMm
  const nh = layout.naturalContentHeightMm
  const w = roundMm(Math.max(BARCODE_MIN_WIDTH_MM, widthMm))
  if (layout.lockAspectRatio && nw && nw > 0.5) {
    const s = sanitizeContentScale(w / nw)
    return {
      contentScale: s,
      contentWidthMm: roundMm(nw * s),
      contentHeightMm: nh ? roundMm(nh * s) : layout.contentHeightMm,
    }
  }
  return {
    contentScale: layout.contentScale,
    contentWidthMm: w,
    contentHeightMm: layout.contentHeightMm,
  }
}

export function buildDefaultLabelPrintLayout(options: {
  printerId: string
  paperWidthMm: number
  paperHeightMm: number
  dpi: number
  baseRotationDeg: number
  marginsMm?: LabelPrintMarginsMm
}): LabelPrintLayout {
  const paper: LabelPaperSpec = {
    widthMm: options.paperWidthMm,
    heightMm: options.paperHeightMm,
    dpi: options.dpi,
  }
  const margins = options.marginsMm ?? defaultMarginsForPrinter(options.printerId)
  const transform = resetTransform(paper, options.baseRotationDeg)
  const presetId = detectPresetId(options.paperWidthMm, options.paperHeightMm)
  const base: LabelPrintLayout = {
    paperWidthMm: paper.widthMm,
    paperHeightMm: paper.heightMm,
    dpi: paper.dpi,
    paperOrientation: orientationFromDimensions(paper.widthMm, paper.heightMm),
    paperPresetId: presetId,
    marginsMm: sanitizeMargins(paper, margins),
    transform,
    contentScale: 1,
    contentWidthMm: 0,
    contentHeightMm: 0,
    lockAspectRatio: true,
    naturalContentWidthMm: 0,
    naturalContentHeightMm: 0,
    workspacePaddingMm: defaultWorkspacePadding(),
    workspaceWidthMm: 0,
    workspaceHeightMm: 0,
  }
  const ws = workspaceSizeMm(base)
  return {
    ...base,
    workspaceWidthMm: ws.widthMm,
    workspaceHeightMm: ws.heightMm,
    confirmedPaperWidthMm: paper.widthMm,
    confirmedPaperHeightMm: paper.heightMm,
    paperFormatConfirmed: true,
  }
}

function detectPresetId(w: number, h: number): LabelPaperPresetId {
  for (const p of LABEL_PAPER_PRESETS) {
    if (p.id === 'custom') continue
    if (roundMm(w) === p.widthMm && roundMm(h) === p.heightMm) return p.id
  }
  return 'custom'
}

export type SanitizeLabelLayoutOptions = {
  /** true = acoplar a rollo del perfil (impresión / confirmación). false = edición libre. */
  enforcePrinterPaper?: boolean
  /** false = no recalcular contentWidth/Height desde natural×scale (p. ej. solo cambió el papel). */
  syncContentDimensionsFromNatural?: boolean
}

const MAX_PAPER_MM = 400

function clampDraftPaperMm(n: unknown, fallback: number): number {
  const x = Number(n)
  if (!Number.isFinite(x)) return fallback
  return roundMm(Math.min(MAX_PAPER_MM, Math.max(5, x)))
}

export function sanitizeLabelPrintLayout(
  printerId: string,
  raw: Partial<LabelPrintLayout> & { transform: LabelContentTransform },
  options?: SanitizeLabelLayoutOptions
): { layout: LabelPrintLayout; paperWarning?: string } {
  let w = clampDraftPaperMm(raw.paperWidthMm, 50)
  let h = clampDraftPaperMm(raw.paperHeightMm, 25)
  let paperWarning: string | undefined
  if (options?.enforcePrinterPaper) {
    const validated = validatePaperForPrinter(printerId, w, h)
    w = validated.widthMm
    h = validated.heightMm
    if (!validated.ok) paperWarning = validated.warning
  } else {
    paperWarning = paperCompatibilityWarning(printerId, w, h)
  }
  const dpi = Number(raw.dpi) > 0 ? Number(raw.dpi) : TSC_TE200_DPI
  const orientation =
    raw.paperOrientation ?? orientationFromDimensions(w, h)
  const swapped = applyOrientation(w, h, orientation)
  w = swapped.widthMm
  h = swapped.heightMm

  const paper: LabelPaperSpec = { widthMm: w, heightMm: h, dpi }
  const marginsMm = sanitizeMargins(paper, raw.marginsMm ?? zeroMargins())

  const compatDraft = paperCompatibilityWarning(printerId, w, h)
  let paperFormatConfirmed: boolean
  if (raw.paperFormatConfirmed === true) paperFormatConfirmed = true
  else if (raw.paperFormatConfirmed === false) paperFormatConfirmed = false
  else paperFormatConfirmed = !compatDraft

  const layout: LabelPrintLayout = {
    paperWidthMm: w,
    paperHeightMm: h,
    dpi,
    paperOrientation: orientation,
    paperPresetId: raw.paperPresetId ?? detectPresetId(w, h),
    marginsMm,
    transform: sanitizeTransform(paper, raw.transform),
    contentScale: sanitizeContentScale(raw.contentScale ?? 1),
    contentWidthMm: roundMm(Number(raw.contentWidthMm) || 0),
    contentHeightMm: roundMm(Number(raw.contentHeightMm) || 0),
    lockAspectRatio: raw.lockAspectRatio !== false,
    naturalContentWidthMm: roundMm(Number(raw.naturalContentWidthMm) || 0),
    naturalContentHeightMm: roundMm(Number(raw.naturalContentHeightMm) || 0),
    workspacePaddingMm: sanitizeWorkspacePadding(raw.workspacePaddingMm),
    workspaceWidthMm: roundMm(Number(raw.workspaceWidthMm) || 0),
    workspaceHeightMm: roundMm(Number(raw.workspaceHeightMm) || 0),
    confirmedPaperWidthMm: roundMm(
      Number(raw.confirmedPaperWidthMm) || clampDraftPaperMm(raw.paperWidthMm, 50)
    ),
    confirmedPaperHeightMm: roundMm(
      Number(raw.confirmedPaperHeightMm) || clampDraftPaperMm(raw.paperHeightMm, 25)
    ),
    paperFormatConfirmed,
  }

  const syncNatural = options?.syncContentDimensionsFromNatural !== false
  if (syncNatural) {
    const scale = effectiveContentScaleFromLayout(layout)
    if (layout.naturalContentWidthMm && layout.naturalContentHeightMm) {
      layout.contentWidthMm = roundMm(layout.naturalContentWidthMm * scale)
      layout.contentHeightMm = roundMm(layout.naturalContentHeightMm * scale)
      layout.contentScale = scale
    }
  }

  const ws = workspaceSizeMm(layout)
  layout.workspaceWidthMm = ws.widthMm
  layout.workspaceHeightMm = ws.heightMm
  layout.workspacePaddingMm = ws.padding

  if (layout.paperFormatConfirmed === false && !options?.enforcePrinterPaper) {
    const draftMsg = paperCompatibilityWarning(printerId, layout.paperWidthMm, layout.paperHeightMm)
    paperWarning =
      draftMsg ??
      'Formato de papel personalizado (borrador). Confirme el formato o verifique el rollo antes de imprimir.'
  }

  return { layout, paperWarning }
}

/** Alinea confirmado al borrador actual (tras aceptación explícita del operador). */
export function confirmPaperFormatDraft(
  layout: LabelPrintLayout,
  printerId: string
): { layout: LabelPrintLayout; paperWarning?: string } {
  const check = validatePaperForPrinter(printerId, layout.paperWidthMm, layout.paperHeightMm)
  const next: LabelPrintLayout = {
    ...layout,
    confirmedPaperWidthMm: layout.paperWidthMm,
    confirmedPaperHeightMm: layout.paperHeightMm,
    paperFormatConfirmed: check.ok,
    paperPresetId: check.ok ? layout.paperPresetId : 'custom',
  }
  const { layout: safe, paperWarning } = sanitizeLabelPrintLayout(
    printerId,
    { ...next, transform: layout.transform },
    { enforcePrinterPaper: false }
  )
  return {
    layout: { ...safe, paperFormatConfirmed: check.ok },
    paperWarning: check.ok ? undefined : check.warning ?? paperWarning,
  }
}

export function applyPaperPreset(
  layout: LabelPrintLayout,
  printerId: string,
  presetId: LabelPaperPresetId,
  custom?: { widthMm: number; heightMm: number }
): { layout: LabelPrintLayout; warning?: string } {
  if (presetId === 'custom' && custom) {
    const w = clampDraftPaperMm(custom.widthMm, layout.paperWidthMm)
    const h = clampDraftPaperMm(custom.heightMm, layout.paperHeightMm)
    const check = validatePaperForPrinter(printerId, w, h)
    const paper: LabelPaperSpec = { widthMm: w, heightMm: h, dpi: layout.dpi }
    const { layout: next, paperWarning } = sanitizeLabelPrintLayout(
      printerId,
      {
        ...layout,
        paperWidthMm: w,
        paperHeightMm: h,
        paperPresetId: 'custom',
        paperOrientation: orientationFromDimensions(w, h),
        paperFormatConfirmed: check.ok,
        transform: sanitizeTransform(paper, layout.transform),
      },
      { enforcePrinterPaper: false }
    )
    return { layout: next, warning: paperWarning ?? check.warning }
  }
  const preset = presetById(presetId)
  if (!preset || presetId === 'custom') return { layout }
  const check = validatePaperForPrinter(printerId, preset.widthMm, preset.heightMm)
  const paper: LabelPaperSpec = {
    widthMm: preset.widthMm,
    heightMm: preset.heightMm,
    dpi: layout.dpi,
  }
  const { layout: next, paperWarning } = sanitizeLabelPrintLayout(
    printerId,
    {
      ...layout,
      paperWidthMm: preset.widthMm,
      paperHeightMm: preset.heightMm,
      paperPresetId: presetId,
      paperOrientation: orientationFromDimensions(preset.widthMm, preset.heightMm),
      paperFormatConfirmed: check.ok,
      transform: sanitizeTransform(paper, layout.transform),
    },
    { enforcePrinterPaper: false }
  )
  return { layout: next, warning: paperWarning ?? check.warning }
}

export function useFullPrintableMargins(paper: LabelPaperSpec): LabelPrintMarginsMm {
  return zeroMargins()
}