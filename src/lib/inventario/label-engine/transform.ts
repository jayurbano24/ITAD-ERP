import {
  checkPrintableOverflow,
  cssPxToMm,
  effectiveRotationDeg,
  resetTransform,
  sanitizeTransform,
} from './geometry'
import {
  printableRect,
  sanitizeContentScale,
  sanitizeMargins,
  zeroMargins,
} from './layout'
import {
  buildDefaultLabelPrintLayout,
  effectiveContentScaleFromLayout,
  layoutToPaperSpec,
  sanitizeLabelPrintLayout,
} from './session'
import { orientationFromDimensions } from './paperPresets'
import type {
  LabelContentSizeMm,
  LabelContentTransform,
  LabelPaperSpec,
  LabelPrintLayout,
  LabelPrintMarginsMm,
  LabelTransformOverflow,
} from './types'

export type LabelLayerStyles = {
  positionLeft: string
  positionTop: string
  positionTransform: string
  rotateTransform: string
  scaleTransform: string
  effectiveRotationDeg: number
}

export type PrintableLayerStyles = {
  left: string
  top: string
  width: string
  height: string
}

export function buildPrintableLayerStyles(
  paper: LabelPaperSpec,
  margins: LabelPrintMarginsMm
): PrintableLayerStyles {
  const area = printableRect(paper, margins)
  return {
    left: `${area.offsetXMm}mm`,
    top: `${area.offsetYMm}mm`,
    width: `${area.widthMm}mm`,
    height: `${area.heightMm}mm`,
  }
}

export function defaultLabelPrintLayout(
  transform: LabelContentTransform,
  marginsMm?: LabelPrintMarginsMm,
  contentScale?: number,
  paper?: LabelPaperSpec
): LabelPrintLayout {
  const p = paper ?? { widthMm: 50, heightMm: 25, dpi: 203 }
  const base = buildDefaultLabelPrintLayout({
    printerId: 'tsc-50x25',
    paperWidthMm: p.widthMm,
    paperHeightMm: p.heightMm,
    dpi: p.dpi,
    baseRotationDeg: transform.baseRotationDeg,
    marginsMm: marginsMm ?? zeroMargins(),
  })
  return {
    ...base,
    transform: sanitizeTransform(p, transform),
    contentScale: sanitizeContentScale(contentScale ?? 1),
  }
}

export function normalizeLabelPrintLayout(
  paper: LabelPaperSpec,
  input: Partial<LabelPrintLayout> | LabelContentTransform,
  printerId = 'tsc-50x25'
): LabelPrintLayout {
  const isTransformOnly =
    input != null &&
    typeof input === 'object' &&
    'positionXmm' in input &&
    !('transform' in input) &&
    !('paperWidthMm' in input)
  if (isTransformOnly) {
    return defaultLabelPrintLayout(input as LabelContentTransform, zeroMargins(), 1, paper)
  }
  const partial = input as Partial<LabelPrintLayout>
  const merged: Partial<LabelPrintLayout> & { transform: LabelContentTransform } = {
    paperWidthMm: partial.paperWidthMm ?? paper.widthMm,
    paperHeightMm: partial.paperHeightMm ?? paper.heightMm,
    dpi: partial.dpi ?? paper.dpi,
    paperOrientation:
      partial.paperOrientation ?? orientationFromDimensions(paper.widthMm, paper.heightMm),
    paperPresetId: partial.paperPresetId ?? 'custom',
    marginsMm: partial.marginsMm,
    transform:
      partial.transform ??
      resetTransform(paper, (partial as LabelContentTransform).baseRotationDeg ?? 0),
    contentScale: partial.contentScale,
    contentWidthMm: partial.contentWidthMm,
    contentHeightMm: partial.contentHeightMm,
    lockAspectRatio: partial.lockAspectRatio,
    naturalContentWidthMm: partial.naturalContentWidthMm,
    naturalContentHeightMm: partial.naturalContentHeightMm,
    workspacePaddingMm: partial.workspacePaddingMm,
  }
  return sanitizeLabelPrintLayout(printerId, merged).layout
}

export function buildLayerStyles(
  transform: LabelContentTransform,
  contentScale = 1
): LabelLayerStyles {
  const rot = effectiveRotationDeg(transform)
  const scale = sanitizeContentScale(contentScale)
  return {
    positionLeft: `${transform.positionXmm}mm`,
    positionTop: `${transform.positionYmm}mm`,
    positionTransform: 'translate(-50%, -50%)',
    rotateTransform: `rotate(${rot}deg)`,
    scaleTransform: `scale(${scale})`,
    effectiveRotationDeg: rot,
  }
}

export function measureLabelContentSizeMm(
  labelEl: HTMLElement,
  paperFallback?: LabelPaperSpec
): LabelContentSizeMm {
  const widthMm = cssPxToMm(labelEl.offsetWidth)
  const heightMm = cssPxToMm(labelEl.scrollHeight)
  const fallbackW = paperFallback?.heightMm ?? 25
  const fallbackH = paperFallback?.widthMm ?? 50
  return {
    widthMm: widthMm > 0.5 ? widthMm : fallbackW,
    heightMm: heightMm > 0.5 ? heightMm : fallbackH,
  }
}

export function readPaperSpecFromDom(paperEl: HTMLElement): LabelPaperSpec {
  const w = Number(paperEl.dataset.paperWidthMm)
  const h = Number(paperEl.dataset.paperHeightMm)
  const dpi = Number(paperEl.dataset.paperDpi)
  return {
    widthMm: Number.isFinite(w) && w > 0 ? w : 50,
    heightMm: Number.isFinite(h) && h > 0 ? h : 25,
    dpi: Number.isFinite(dpi) && dpi > 0 ? dpi : 203,
  }
}

function asStyledElement(node: Element | null | undefined): HTMLElement | null {
  if (!node || node.nodeType !== 1) return null
  const el = node as HTMLElement
  return typeof el.style === 'object' && el.style != null ? el : null
}

function queryLabelLayers(doc: Document) {
  const paper = asStyledElement(doc.querySelector('.label-paper'))
  const printable = asStyledElement(
    doc.querySelector('[data-testid="label-printable-area"]') ??
      doc.querySelector('[data-testid="label-printable"]') ??
      doc.querySelector('.label-printable-area') ??
      doc.querySelector('.label-printable')
  )
  const position = asStyledElement(
    doc.querySelector('[data-testid="label-position"]') ??
      doc.querySelector('.label-position') ??
      doc.querySelector('.label-content-mount')
  )
  const scale = asStyledElement(
    doc.querySelector('[data-testid="label-content-size"]') ??
      doc.querySelector('[data-testid="label-content-scale"]') ??
      doc.querySelector('.label-content-size') ??
      doc.querySelector('.label-content-scale')
  )
  const rotate = asStyledElement(
    doc.querySelector('[data-testid="label-rotation"]') ??
      doc.querySelector('[data-testid="label-content-rotate"]') ??
      doc.querySelector('.label-rotation') ??
      doc.querySelector('.label-content-rotate')
  )
  const label = asStyledElement(
    (rotate?.querySelector('.label') ??
      scale?.querySelector('.label-content-rotate .label') ??
      position?.querySelector('.label-content-scale .label-content-rotate .label') ??
      position?.querySelector('.label-content-rotate .label') ??
      position?.querySelector('.label')) as Element | null
  )
  return { paper, printable, position, scale, rotate, label }
}

/** @deprecated Usar buildLayerStyles; conservado para tests legacy. */
export function computeMountStyle(
  _paper: LabelPaperSpec,
  _content: LabelContentSizeMm,
  transform: LabelContentTransform
) {
  const layers = buildLayerStyles(transform)
  return {
    leftMm: layers.positionLeft,
    topMm: layers.positionTop,
    transform: `${layers.positionTransform} ${layers.rotateTransform}`,
    transformOrigin: 'center center',
  }
}

export type DomTransformDiagnostics = {
  reactX: number
  reactY: number
  effectiveRotationDeg: number
  positionInlineLeft: string
  positionInlineTop: string
  positionInlineTransform: string
  rotateInlineTransform: string
  computedPositionLeft: string
  computedPositionTop: string
  computedPositionTransform: string
  computedRotateTransform: string
  positionRect: { x: number; y: number; w: number; h: number }
  paperRect: { w: number; h: number }
  applySucceeded: boolean
  layerStatus: 'ok' | 'missing-paper' | 'missing-position' | 'missing-label'
}

export function applyLabelLayoutToDocument(
  doc: Document,
  layout: LabelPrintLayout,
  printerId = 'tsc-50x25'
): LabelTransformOverflow | null {
  const { paper, printable, position, scale, rotate, label } = queryLabelLayers(doc)
  if (!paper || !position) {
    return null
  }

  const paperFromDom = readPaperSpecFromDom(paper)
  const normalized = normalizeLabelPrintLayout(paperFromDom, layout, printerId)
  const paperSpec = layoutToPaperSpec(normalized)
  const margins = normalized.marginsMm
  const contentScale = effectiveContentScaleFromLayout(normalized)
  const safe = normalized.transform
  const layers = buildLayerStyles(safe, contentScale)
  const printableStyles = buildPrintableLayerStyles(paperSpec, margins)

  if (printable) {
    printable.style.position = 'absolute'
    printable.style.left = printableStyles.left
    printable.style.top = printableStyles.top
    printable.style.width = printableStyles.width
    printable.style.height = printableStyles.height
    printable.style.boxSizing = 'border-box'
    printable.style.pointerEvents = 'none'
  }

  position.style.position = 'absolute'
  position.style.left = layers.positionLeft
  position.style.top = layers.positionTop
  position.style.transform = layers.positionTransform
  position.style.transformOrigin = 'center center'
  position.style.display = 'inline-block'

  if (scale) {
    scale.style.transform = layers.scaleTransform
    scale.style.transformOrigin = 'center center'
    scale.style.display = 'inline-block'
  }

  if (rotate) {
    rotate.style.transform = layers.rotateTransform
    rotate.style.transformOrigin = 'center center'
    rotate.style.display = 'inline-block'
  } else if (!scale) {
    position.style.transform = `${layers.positionTransform} ${layers.rotateTransform}`
  }

  if (!label) {
    return null
  }

  const measured = measureLabelContentSizeMm(label, paperSpec)
  const unscaled =
    contentScale > 0.01
      ? {
          widthMm: measured.widthMm / contentScale,
          heightMm: measured.heightMm / contentScale,
        }
      : measured
  return checkPrintableOverflow(paperSpec, unscaled, safe, {
    marginsMm: margins,
    contentScale,
  })
}

export function applyLabelTransformToDocument(
  doc: Document,
  transform: LabelContentTransform
): LabelTransformOverflow | null {
  return applyLabelLayoutToDocument(doc, defaultLabelPrintLayout(transform))
}

function emptyDomDiagnostics(
  transform: LabelContentTransform,
  layerStatus: DomTransformDiagnostics['layerStatus']
): DomTransformDiagnostics {
  return {
    reactX: transform.positionXmm,
    reactY: transform.positionYmm,
    effectiveRotationDeg: effectiveRotationDeg(transform),
    positionInlineLeft: '',
    positionInlineTop: '',
    positionInlineTransform: '',
    rotateInlineTransform: '',
    computedPositionLeft: '',
    computedPositionTop: '',
    computedPositionTransform: '',
    computedRotateTransform: '',
    positionRect: { x: 0, y: 0, w: 0, h: 0 },
    paperRect: { w: 0, h: 0 },
    applySucceeded: false,
    layerStatus,
  }
}

/** Re-export explícito (evita imports rotos en el bundle cliente). */
export { effectiveRotationDeg, rotatedContentBounds } from './geometry'

export function readDomTransformDiagnostics(
  doc: Document | null | undefined,
  transform: LabelContentTransform
): DomTransformDiagnostics | null {
  if (!doc) return null
  const win = doc.defaultView
  if (!win) return null
  const { paper, position, rotate, label } = queryLabelLayers(doc)
  if (!paper) {
    return emptyDomDiagnostics(transform, 'missing-paper')
  }
  if (!position) {
    return emptyDomDiagnostics(transform, 'missing-position')
  }
  const posCs = win.getComputedStyle(position)
  const rotEl =
    rotate ??
    asStyledElement(position.querySelector('.label-content-rotate')) ??
    position
  const rotCs = win.getComputedStyle(rotEl)
  const pRect = position.getBoundingClientRect()
  const paperRect = paper.getBoundingClientRect()
  const hasLabel = Boolean(label)
  return {
    reactX: transform.positionXmm,
    reactY: transform.positionYmm,
    effectiveRotationDeg: effectiveRotationDeg(transform),
    positionInlineLeft: position.style.left,
    positionInlineTop: position.style.top,
    positionInlineTransform: position.style.transform,
    rotateInlineTransform: rotEl.style.transform ?? '',
    computedPositionLeft: posCs.left,
    computedPositionTop: posCs.top,
    computedPositionTransform: posCs.transform,
    computedRotateTransform: rotCs.transform,
    positionRect: { x: pRect.x, y: pRect.y, w: pRect.width, h: pRect.height },
    paperRect: { w: paperRect.width, h: paperRect.height },
    applySucceeded: Boolean(position.style.left && /mm$/.test(position.style.left)),
    layerStatus: hasLabel ? 'ok' : 'missing-label',
  }
}