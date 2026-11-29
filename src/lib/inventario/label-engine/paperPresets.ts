import type { LabelPaperOrientation, LabelPaperPresetId } from './types'

export type LabelPaperPreset = {
  id: LabelPaperPresetId
  label: string
  widthMm: number
  heightMm: number
}

export const LABEL_PAPER_PRESETS: LabelPaperPreset[] = [
  { id: '50x25', label: '50 × 25 mm', widthMm: 50, heightMm: 25 },
  { id: '25x50', label: '25 × 50 mm', widthMm: 25, heightMm: 50 },
  { id: '60x40', label: '60 × 40 mm', widthMm: 60, heightMm: 40 },
  { id: '70x30', label: '70 × 30 mm', widthMm: 70, heightMm: 30 },
  { id: '100x50', label: '100 × 50 mm', widthMm: 100, heightMm: 50 },
  { id: '100x100', label: '100 × 100 mm', widthMm: 100, heightMm: 100 },
  { id: 'custom', label: 'Personalizado', widthMm: 0, heightMm: 0 },
]

export function presetById(id: LabelPaperPresetId): LabelPaperPreset | undefined {
  return LABEL_PAPER_PRESETS.find((p) => p.id === id)
}

export function orientationFromDimensions(
  widthMm: number,
  heightMm: number
): LabelPaperOrientation {
  return widthMm >= heightMm ? 'landscape' : 'portrait'
}

export function applyOrientation(
  widthMm: number,
  heightMm: number,
  orientation: LabelPaperOrientation
): { widthMm: number; heightMm: number } {
  const landscape = widthMm >= heightMm
  const wantLandscape = orientation === 'landscape'
  if (landscape === wantLandscape) return { widthMm, heightMm }
  return { widthMm: heightMm, heightMm: widthMm }
}