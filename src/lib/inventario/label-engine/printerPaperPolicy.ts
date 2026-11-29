import { roundMm } from './geometry'
import type { LabelPaperPresetId } from './types'

export type PaperValidationResult = {
  ok: boolean
  widthMm: number
  heightMm: number
  warning?: string
}

type PrinterPaperCap = {
  /** Pares permitidos (ancho × alto físico del rollo). */
  allowed: Array<{ widthMm: number; heightMm: number }>
  name: string
}

const CAPS: Record<string, PrinterPaperCap> = {
  'tsc-50x25': {
    name: 'TSC — 50 × 25 mm',
    allowed: [
      { widthMm: 50, heightMm: 25 },
      { widthMm: 25, heightMm: 50 },
    ],
  },
  'tsc-58x40': {
    name: 'TSC — 58 × 40 mm',
    allowed: [
      { widthMm: 58, heightMm: 40 },
      { widthMm: 40, heightMm: 58 },
    ],
  },
  'dymo-30256': {
    name: 'DYMO 30256',
    allowed: [{ widthMm: 59, heightMm: 102 }],
  },
  'dymo-30252': {
    name: 'DYMO 30252',
    allowed: [{ widthMm: 25, heightMm: 54 }],
  },
}

function matchesAllowed(
  allowed: Array<{ widthMm: number; heightMm: number }>,
  w: number,
  h: number
): boolean {
  const ew = roundMm(w)
  const eh = roundMm(h)
  return allowed.some((a) => roundMm(a.widthMm) === ew && roundMm(a.heightMm) === eh)
}

/** Valida tamaño físico vs. rollo/capacidad del perfil de impresora (no simula driver Windows). */
/** Solo advertencia; no altera dimensiones (modo edición). */
export function paperCompatibilityWarning(
  printerId: string,
  widthMm: number,
  heightMm: number
): string | undefined {
  const r = validatePaperForPrinter(printerId, widthMm, heightMm)
  return r.ok ? undefined : r.warning
}

export function validatePaperForPrinter(
  printerId: string,
  widthMm: number,
  heightMm: number
): PaperValidationResult {
  const w = roundMm(Math.max(5, widthMm))
  const h = roundMm(Math.max(5, heightMm))
  if (printerId === 'sheet') {
    return { ok: true, widthMm: w, heightMm: h }
  }
  const cap = CAPS[printerId]
  if (!cap) return { ok: true, widthMm: w, heightMm: h }
  if (matchesAllowed(cap.allowed, w, h)) {
    return { ok: true, widthMm: w, heightMm: h }
  }
  const fallback = cap.allowed[0]
  return {
    ok: false,
    widthMm: fallback.widthMm,
    heightMm: fallback.heightMm,
    warning: `El rollo físico de ${cap.name} no admite ${w}×${h} mm. No puede ampliar el soporte por software: use el formato del rollo cargado y ajuste márgenes/escala del diseño.`,
  }
}

export function presetAllowedForPrinter(
  printerId: string,
  presetId: LabelPaperPresetId
): boolean {
  if (presetId === 'custom' || printerId === 'sheet') return true
  const cap = CAPS[printerId]
  if (!cap) return true
  const fromPreset = CAPS[printerId]
  if (!fromPreset) return true
  // Presets grandes no válidos en TSC 50x25
  const presetSizes: Record<string, { w: number; h: number }> = {
    '50x25': { w: 50, h: 25 },
    '25x50': { w: 25, h: 50 },
    '60x40': { w: 60, h: 40 },
    '70x30': { w: 70, h: 30 },
    '100x50': { w: 100, h: 50 },
    '100x100': { w: 100, h: 100 },
  }
  const p = presetSizes[presetId]
  if (!p) return true
  return matchesAllowed(cap.allowed, p.w, p.h)
}