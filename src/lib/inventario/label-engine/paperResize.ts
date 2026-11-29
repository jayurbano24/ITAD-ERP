import { roundMm } from './geometry'
import { orientationFromDimensions } from './paperPresets'
import { paperCompatibilityWarning } from './printerPaperPolicy'
import { sanitizeLabelPrintLayout } from './session'
import type { LabelPrintLayout, LabelWorkspacePaddingMm } from './types'
import { workspaceSizeMm, withWorkspaceSize } from './workspace'

export type PaperResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

export type PaperResizeStart = {
  paperWidthMm: number
  paperHeightMm: number
  padding: LabelWorkspacePaddingMm
}

const MIN_PAPER_MM = 5

/**
 * Redimensiona el papel físico (`.label-paper`) en modo edición (sin acoplar al rollo TSC).
 */
export function resizePaperFromHandle(
  layout: LabelPrintLayout,
  printerId: string,
  handle: PaperResizeHandle,
  start: PaperResizeStart,
  deltaWidthMm: number,
  deltaHeightMm: number
): { layout: LabelPrintLayout; paperWarning?: string } {
  let paperW = start.paperWidthMm
  let paperH = start.paperHeightMm
  let { topMm, rightMm, bottomMm, leftMm } = { ...start.padding }

  if (handle.includes('e')) {
    paperW = roundMm(paperW + deltaWidthMm)
  }
  if (handle.includes('w')) {
    paperW = roundMm(paperW + deltaWidthMm)
    leftMm = roundMm(leftMm - deltaWidthMm)
  }
  if (handle.includes('s')) {
    paperH = roundMm(paperH + deltaHeightMm)
  }
  if (handle.includes('n')) {
    paperH = roundMm(paperH + deltaHeightMm)
    topMm = roundMm(topMm - deltaHeightMm)
  }

  paperW = Math.max(MIN_PAPER_MM, paperW)
  paperH = Math.max(MIN_PAPER_MM, paperH)
  topMm = Math.max(0, topMm)
  leftMm = Math.max(0, leftMm)

  const ws = workspaceSizeMm(layout)
  const minWorkspaceW = paperW + leftMm + Math.max(5, rightMm)
  const minWorkspaceH = paperH + topMm + Math.max(5, bottomMm)

  let next: LabelPrintLayout = {
    ...layout,
    paperWidthMm: paperW,
    paperHeightMm: paperH,
    paperPresetId: 'custom',
    paperOrientation: orientationFromDimensions(paperW, paperH),
    workspacePaddingMm: { topMm, rightMm, bottomMm, leftMm },
    paperFormatConfirmed: false,
    confirmedPaperWidthMm: layout.confirmedPaperWidthMm ?? layout.paperWidthMm,
    confirmedPaperHeightMm: layout.confirmedPaperHeightMm ?? layout.paperHeightMm,
    transform: layout.transform,
    contentScale: layout.contentScale,
    contentWidthMm: layout.contentWidthMm,
    contentHeightMm: layout.contentHeightMm,
    naturalContentWidthMm: layout.naturalContentWidthMm,
    naturalContentHeightMm: layout.naturalContentHeightMm,
    lockAspectRatio: layout.lockAspectRatio,
  }

  next = withWorkspaceSize(next, Math.max(ws.widthMm, minWorkspaceW), Math.max(ws.heightMm, minWorkspaceH))

  const info = paperCompatibilityWarning(printerId, paperW, paperH)

  const { layout: safe } = sanitizeLabelPrintLayout(
    printerId,
    { ...next, transform: layout.transform },
    { enforcePrinterPaper: false, syncContentDimensionsFromNatural: false }
  )

  return {
    layout: {
      ...safe,
      paperFormatConfirmed: false,
      transform: layout.transform,
      contentScale: layout.contentScale,
      contentWidthMm: layout.contentWidthMm,
      contentHeightMm: layout.contentHeightMm,
      naturalContentWidthMm: layout.naturalContentWidthMm,
      naturalContentHeightMm: layout.naturalContentHeightMm,
    },
    paperWarning: info,
  }
}