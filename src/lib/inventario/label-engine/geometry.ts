import { printableRect, sanitizeContentScale, sanitizeMargins, zeroMargins } from './layout'
import type {
  LabelAlignMode,
  LabelContentSizeMm,
  LabelContentTransform,
  LabelPaperSpec,
  LabelPrintMarginsMm,
  LabelTransformOverflow,
  RotatedBoundsMm,
} from './types'
import { CSS_PX_PER_MM } from './types'

export function effectiveRotationDeg(t: LabelContentTransform): number {
  return t.baseRotationDeg + t.fineRotationDeg
}

export function roundMm(n: number, decimals = 1): number {
  const p = 10 ** decimals
  return Math.round(n * p) / p
}

export { CSS_PX_PER_MM } from './types'

export function cssPxToMm(px: number): number {
  return (px / 96) * 25.4
}

export function cssMmToPx(mm: number): number {
  return mm * CSS_PX_PER_MM
}

/** Tamaño del lienzo iframe = mismo mapeo que mm en impresión (~96 dpi CSS). */
export function paperViewportCssPx(paper: LabelPaperSpec): { widthPx: number; heightPx: number } {
  return {
    widthPx: Math.round(cssMmToPx(paper.widthMm)),
    heightPx: Math.round(cssMmToPx(paper.heightMm)),
  }
}

export function screenDeltaToPaperMm(
  deltaPx: number,
  containerPx: number,
  paperMm: number
): number {
  if (containerPx < 1) return 0
  return (deltaPx / containerPx) * paperMm
}

/** Bounding box axis-aligned del rectángulo w×h tras rotar deg alrededor del centro. */
export function rotatedContentBounds(
  size: LabelContentSizeMm,
  rotationDeg: number,
  centerXMm: number,
  centerYMm: number
): RotatedBoundsMm {
  const w = size.widthMm
  const h = size.heightMm
  const rad = (rotationDeg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const corners = [
    { x: -w / 2, y: -h / 2 },
    { x: w / 2, y: -h / 2 },
    { x: w / 2, y: h / 2 },
    { x: -w / 2, y: h / 2 },
  ].map(({ x, y }) => ({
    x: centerXMm + x * cos - y * sin,
    y: centerYMm + x * sin + y * cos,
  }))
  const xs = corners.map((c) => c.x)
  const ys = corners.map((c) => c.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  return {
    widthMm: maxX - minX,
    heightMm: maxY - minY,
    minXMm: minX,
    minYMm: minY,
    maxXMm: maxX,
    maxYMm: maxY,
  }
}

export function contentCenterOnPaper(
  _paper: LabelPaperSpec,
  transform: LabelContentTransform
): { cx: number; cy: number } {
  return {
    cx: transform.positionXmm,
    cy: transform.positionYmm,
  }
}

export function paperCenterMm(paper: LabelPaperSpec): { x: number; y: number } {
  return {
    x: roundMm(paper.widthMm / 2),
    y: roundMm(paper.heightMm / 2),
  }
}

/** Rechaza NaN y perfiles corruptos (p. ej. Y=102.5 en papel 25 mm). */
export function sanitizeTransform(
  paper: LabelPaperSpec,
  transform: LabelContentTransform
): LabelContentTransform {
  let x = Number(transform.positionXmm)
  let y = Number(transform.positionYmm)
  const base = Number(transform.baseRotationDeg) || 0
  let fine = Number(transform.fineRotationDeg) || 0
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return resetTransform(paper, base)
  }
  const corruptLegacy =
    (y > paper.heightMm * 2.5 && y > 50) ||
    (x > paper.widthMm * 2.5 && x > 80) ||
    Math.abs(x) > 600 ||
    Math.abs(y) > 600
  if (corruptLegacy) {
    return {
      ...resetTransform(paper, base),
      fineRotationDeg: fine,
    }
  }
  return {
    positionXmm: roundMm(x),
    positionYmm: roundMm(y),
    baseRotationDeg: base,
    fineRotationDeg: roundMm(fine, 1),
  }
}

export function checkPrintableOverflow(
  paper: LabelPaperSpec,
  content: LabelContentSizeMm,
  transform: LabelContentTransform,
  options?: {
    toleranceMm?: number
    marginsMm?: LabelPrintMarginsMm
    contentScale?: number
  }
): LabelTransformOverflow {
  const toleranceMm = options?.toleranceMm ?? 0.05
  const margins = sanitizeMargins(paper, options?.marginsMm ?? zeroMargins())
  const scale = sanitizeContentScale(options?.contentScale ?? 1)
  const area = printableRect(paper, margins)
  const scaledContent: LabelContentSizeMm = {
    widthMm: content.widthMm * scale,
    heightMm: content.heightMm * scale,
  }
  const { cx, cy } = contentCenterOnPaper(paper, transform)
  const rot = effectiveRotationDeg(transform)
  const bounds = rotatedContentBounds(scaledContent, rot, cx, cy)
  const minX = area.offsetXMm - toleranceMm
  const minY = area.offsetYMm - toleranceMm
  const maxX = area.offsetXMm + area.widthMm + toleranceMm
  const maxY = area.offsetYMm + area.heightMm + toleranceMm
  const exceeds =
    bounds.minXMm < minX ||
    bounds.minYMm < minY ||
    bounds.maxXMm > maxX ||
    bounds.maxYMm > maxY
  return { exceedsPrintableArea: exceeds, bounds }
}

/** El diseño no intersecta el rectángulo del papel físico (origen esquina sup. izq. del papel). */
export function designCompletelyOutsidePaper(
  bounds: RotatedBoundsMm,
  paper: LabelPaperSpec,
  toleranceMm = 0.05
): boolean {
  return (
    bounds.maxXMm < -toleranceMm ||
    bounds.minXMm > paper.widthMm + toleranceMm ||
    bounds.maxYMm < -toleranceMm ||
    bounds.minYMm > paper.heightMm + toleranceMm
  )
}

/** Desplazamiento en ejes del papel (independiente de la rotación del contenido). */
export function nudgePaperSpace(
  transform: LabelContentTransform,
  dxMm: number,
  dyMm: number
): LabelContentTransform {
  return {
    ...transform,
    positionXmm: roundMm(transform.positionXmm + dxMm),
    positionYmm: roundMm(transform.positionYmm + dyMm),
  }
}

export function rotateFineBy(
  transform: LabelContentTransform,
  deltaDeg: number
): LabelContentTransform {
  return {
    ...transform,
    fineRotationDeg: roundMm(transform.fineRotationDeg + deltaDeg, 1),
  }
}

export function setBaseOrientation(
  transform: LabelContentTransform,
  baseRotationDeg: number
): LabelContentTransform {
  return {
    positionXmm: transform.positionXmm,
    positionYmm: transform.positionYmm,
    baseRotationDeg,
    fineRotationDeg: 0,
  }
}

export function resetTransform(
  paper: LabelPaperSpec,
  baseRotationDeg: number,
  _marginsMm?: LabelPrintMarginsMm
): LabelContentTransform {
  const c = paperCenterMm(paper)
  return {
    positionXmm: c.x,
    positionYmm: c.y,
    baseRotationDeg,
    fineRotationDeg: 0,
  }
}

/** Escala uniforme máxima para que el contenido quepa en el área imprimible (sin mover el centro). */
export function contentScaleToFitPrintable(
  paper: LabelPaperSpec,
  content: LabelContentSizeMm,
  transform: LabelContentTransform,
  marginsMm?: LabelPrintMarginsMm
): number {
  const area = printableRect(paper, marginsMm ?? zeroMargins())
  if (area.widthMm < 0.1 || area.heightMm < 0.1) return 1
  const rot = effectiveRotationDeg(transform)
  const { cx, cy } = contentCenterOnPaper(paper, transform)
  const bounds = rotatedContentBounds(content, rot, cx, cy)
  const w = bounds.maxXMm - bounds.minXMm
  const h = bounds.maxYMm - bounds.minYMm
  if (w < 0.01 || h < 0.01) return 1
  const scaleW = area.widthMm / w
  const scaleH = area.heightMm / h
  return sanitizeContentScale(Math.min(scaleW, scaleH))
}

export type LabelAlignOptions = {
  marginsMm?: LabelPrintMarginsMm
  contentScale?: number
}

export function alignTransform(
  paper: LabelPaperSpec,
  content: LabelContentSizeMm,
  transform: LabelContentTransform,
  mode: LabelAlignMode,
  options?: LabelAlignOptions
): LabelContentTransform {
  const margins = sanitizeMargins(paper, options?.marginsMm ?? zeroMargins())
  const scale = sanitizeContentScale(options?.contentScale ?? 1)
  const scaledContent: LabelContentSizeMm = {
    widthMm: content.widthMm * scale,
    heightMm: content.heightMm * scale,
  }
  const rot = effectiveRotationDeg(transform)
  const { cx, cy } = contentCenterOnPaper(paper, transform)
  const bounds = rotatedContentBounds(scaledContent, rot, cx, cy)
  const area = printableRect(paper, margins)

  if (mode === 'center') {
    const pc = paperCenterMm(paper)
    return {
      ...transform,
      positionXmm: pc.x,
      positionYmm: pc.y,
    }
  }

  let targetCx = cx
  let targetCy = cy

  switch (mode) {
    case 'left':
      targetCx = cx + (area.offsetXMm - bounds.minXMm)
      break
    case 'right':
      targetCx = cx + (area.offsetXMm + area.widthMm - bounds.maxXMm)
      break
    case 'top':
      targetCy = cy + (area.offsetYMm - bounds.minYMm)
      break
    case 'bottom':
      targetCy = cy + (area.offsetYMm + area.heightMm - bounds.maxYMm)
      break
    case 'centerH':
      targetCx = area.centerXmm + (cx - (bounds.minXMm + bounds.maxXMm) / 2)
      break
    case 'centerV':
      targetCy = area.centerYmm + (cy - (bounds.minYMm + bounds.maxYMm) / 2)
      break
    default:
      break
  }

  return {
    ...transform,
    positionXmm: roundMm(targetCx),
    positionYmm: roundMm(targetCy),
  }
}