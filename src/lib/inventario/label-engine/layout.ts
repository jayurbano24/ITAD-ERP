import type { LabelPaperSpec, LabelPrintMarginsMm, LabelPrintableRectMm } from './types'

function roundMm(value: number, decimals = 1): number {
  const p = 10 ** decimals
  return Math.round(value * p) / p
}

/** Zona no garantizada en TSC TE200/TC200 (térmica directa); 0 mm en UI no implica borde físico. */
export const TSC_TE200_DRIVER_HINT_MARGINS_MM: LabelPrintMarginsMm = {
  topMm: 1,
  rightMm: 1,
  bottomMm: 1,
  leftMm: 1,
}

export function zeroMargins(): LabelPrintMarginsMm {
  return { topMm: 0, rightMm: 0, bottomMm: 0, leftMm: 0 }
}

export function defaultMarginsForPrinter(printerId: string): LabelPrintMarginsMm {
  if (printerId.startsWith('tsc-')) return { ...TSC_TE200_DRIVER_HINT_MARGINS_MM }
  return zeroMargins()
}

export function sanitizeMargins(
  paper: LabelPaperSpec,
  margins?: LabelPrintMarginsMm | null
): LabelPrintMarginsMm {
  const m = margins ?? zeroMargins()
  const top = Math.max(0, roundMm(Number(m.topMm) || 0))
  const right = Math.max(0, roundMm(Number(m.rightMm) || 0))
  const bottom = Math.max(0, roundMm(Number(m.bottomMm) || 0))
  const left = Math.max(0, roundMm(Number(m.leftMm) || 0))
  const maxHoriz = Math.max(0, paper.widthMm - 0.5)
  const maxVert = Math.max(0, paper.heightMm - 0.5)
  let h = left + right
  let v = top + bottom
  if (h > maxHoriz) {
    const k = maxHoriz / h
    return {
      topMm: roundMm(top * k),
      rightMm: roundMm(right * k),
      bottomMm: roundMm(bottom * k),
      leftMm: roundMm(left * k),
    }
  }
  if (v > maxVert) {
    const k = maxVert / v
    return {
      topMm: roundMm(top * k),
      rightMm: roundMm(right * k),
      bottomMm: roundMm(bottom * k),
      leftMm: roundMm(left * k),
    }
  }
  return { topMm: top, rightMm: right, bottomMm: bottom, leftMm: left }
}

export function sanitizeContentScale(scale: number): number {
  const s = Number(scale)
  if (!Number.isFinite(s) || s <= 0) return 1
  return roundMm(Math.min(2.5, Math.max(0.25, s)), 2)
}

export function printableRect(
  paper: LabelPaperSpec,
  margins: LabelPrintMarginsMm
): LabelPrintableRectMm {
  const m = sanitizeMargins(paper, margins)
  const widthMm = roundMm(paper.widthMm - m.leftMm - m.rightMm)
  const heightMm = roundMm(paper.heightMm - m.topMm - m.bottomMm)
  const centerX = roundMm(m.leftMm + widthMm / 2)
  const centerY = roundMm(m.topMm + heightMm / 2)
  return {
    offsetXMm: m.leftMm,
    offsetYMm: m.topMm,
    widthMm: Math.max(0, widthMm),
    heightMm: Math.max(0, heightMm),
    centerXmm: centerX,
    centerYmm: centerY,
  }
}

export function marginsPromiseZeroWarning(margins: LabelPrintMarginsMm): boolean {
  return (
    margins.topMm < 0.05 &&
    margins.rightMm < 0.05 &&
    margins.bottomMm < 0.05 &&
    margins.leftMm < 0.05
  )
}