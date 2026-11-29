import {
  alignTransform,
  contentScaleToFitPrintable,
  effectiveRotationDeg,
  paperCenterMm,
  resetTransform,
  rotatedContentBounds,
} from './geometry'
import { printableRect, sanitizeContentScale, zeroMargins } from './layout'
import {
  BARCODE_MIN_HEIGHT_MM,
  BARCODE_MIN_WIDTH_MM,
  contentRenderSizeMm,
  effectiveContentScaleFromLayout,
  layoutToPaperSpec,
  syncContentDimensionsFromScale,
} from './session'
import type {
  LabelContentSizeMm,
  LabelFitAction,
  LabelPaperSpec,
  LabelPrintLayout,
} from './types'

export type FitActionResult = {
  layout: LabelPrintLayout
  warning?: string
}

function scaledNatural(
  layout: LabelPrintLayout,
  measured: LabelContentSizeMm
): LabelContentSizeMm {
  return contentRenderSizeMm(layout, measured)
}

function minScaleForBarcode(scale: number, layout: LabelPrintLayout): { scale: number; warned: boolean } {
  const nw = layout.naturalContentWidthMm || BARCODE_MIN_WIDTH_MM
  const nh = layout.naturalContentHeightMm || BARCODE_MIN_HEIGHT_MM
  const minW = BARCODE_MIN_WIDTH_MM / nw
  const minH = BARCODE_MIN_HEIGHT_MM / nh
  const floor = Math.max(minW, minH)
  if (scale < floor) {
    return { scale: sanitizeContentScale(floor), warned: true }
  }
  return { scale: sanitizeContentScale(scale), warned: false }
}

function scaleToFitWidth(
  paper: LabelPaperSpec,
  layout: LabelPrintLayout,
  content: LabelContentSizeMm
): number {
  const area = printableRect(paper, layout.marginsMm)
  const rot = effectiveRotationDeg(layout.transform)
  const { cx, cy } = { cx: layout.transform.positionXmm, cy: layout.transform.positionYmm }
  const b = rotatedContentBounds(content, rot, cx, cy)
  const bw = b.maxXMm - b.minXMm
  if (bw < 0.01) return layout.contentScale
  const current = effectiveContentScaleFromLayout(layout)
  return sanitizeContentScale(current * (area.widthMm / bw))
}

function scaleToFitHeight(
  paper: LabelPaperSpec,
  layout: LabelPrintLayout,
  content: LabelContentSizeMm
): number {
  const area = printableRect(paper, layout.marginsMm)
  const rot = effectiveRotationDeg(layout.transform)
  const { cx, cy } = { cx: layout.transform.positionXmm, cy: layout.transform.positionYmm }
  const b = rotatedContentBounds(content, rot, cx, cy)
  const bh = b.maxYMm - b.minYMm
  if (bh < 0.01) return layout.contentScale
  const current = effectiveContentScaleFromLayout(layout)
  return sanitizeContentScale(current * (area.heightMm / bh))
}

export function runLabelFitAction(
  action: LabelFitAction,
  layout: LabelPrintLayout,
  measuredContent: LabelContentSizeMm
): FitActionResult {
  const paper = layoutToPaperSpec(layout)
  const content = scaledNatural(layout, measuredContent)
  let warning: string | undefined
  let next: LabelPrintLayout = { ...layout }

  switch (action) {
    case 'reset-size': {
      const dims = syncContentDimensionsFromScale(next, 1)
      return { layout: { ...next, ...dims } }
    }
    case 'center-printable': {
      const area = printableRect(paper, layout.marginsMm)
      next = {
        ...next,
        transform: {
          ...layout.transform,
          positionXmm: area.centerXmm,
          positionYmm: area.centerYmm,
        },
      }
      return { layout: next }
    }
    case 'center-h':
      next = {
        ...next,
        transform: alignTransform(paper, content, layout.transform, 'centerH', {
          marginsMm: layout.marginsMm,
          contentScale: effectiveContentScaleFromLayout(layout),
        }),
      }
      return { layout: next }
    case 'center-v':
      next = {
        ...next,
        transform: alignTransform(paper, content, layout.transform, 'centerV', {
          marginsMm: layout.marginsMm,
          contentScale: effectiveContentScaleFromLayout(layout),
        }),
      }
      return { layout: next }
    case 'fit-printable': {
      let scale = contentScaleToFitPrintable(
        paper,
        measuredContent,
        layout.transform,
        layout.marginsMm
      )
      const clamped = minScaleForBarcode(scale, layout)
      scale = clamped.scale
      if (clamped.warned) {
        warning =
          'No se puede reducir más sin comprometer la legibilidad del código de barras (mínimo orientativo).'
      }
      const dims = syncContentDimensionsFromScale(next, scale)
      const area = printableRect(paper, layout.marginsMm)
      next = {
        ...next,
        ...dims,
        transform: {
          ...layout.transform,
          positionXmm: area.centerXmm,
          positionYmm: area.centerYmm,
        },
      }
      return { layout: next, warning }
    }
    case 'fit-width': {
      let scale = scaleToFitWidth(paper, layout, measuredContent)
      const clamped = minScaleForBarcode(scale, layout)
      scale = clamped.scale
      if (clamped.warned) warning = 'Escala limitada por tamaño mínimo de código de barras.'
      return { layout: { ...next, ...syncContentDimensionsFromScale(next, scale) }, warning }
    }
    case 'fit-height': {
      let scale = scaleToFitHeight(paper, layout, measuredContent)
      const clamped = minScaleForBarcode(scale, layout)
      scale = clamped.scale
      if (clamped.warned) warning = 'Escala limitada por tamaño mínimo de código de barras.'
      return { layout: { ...next, ...syncContentDimensionsFromScale(next, scale) }, warning }
    }
    case 'maximize': {
      const scaleW = scaleToFitWidth(paper, layout, measuredContent)
      const scaleH = scaleToFitHeight(paper, layout, measuredContent)
      let scale = Math.min(scaleW, scaleH)
      const clamped = minScaleForBarcode(scale, layout)
      scale = clamped.scale
      if (clamped.warned) warning = 'No cabe al máximo sin reducir el código de barras por debajo del mínimo.'
      return { layout: { ...next, ...syncContentDimensionsFromScale(next, scale) }, warning }
    }
    default:
      return { layout: next }
  }
}

export function resetLayoutTransform(
  paper: LabelPaperSpec,
  layout: LabelPrintLayout,
  baseRotationDeg: number
): LabelPrintLayout {
  return {
    ...layout,
    transform: resetTransform(paper, baseRotationDeg, zeroMargins()),
  }
}