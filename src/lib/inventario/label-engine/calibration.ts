import { defaultMarginsForPrinter, sanitizeContentScale, sanitizeMargins } from './layout'
import { defaultWorkspacePadding, sanitizeWorkspacePadding } from './workspace'
import { orientationFromDimensions } from './paperPresets'
import { buildDefaultLabelPrintLayout } from './session'
import type {
  LabelContentTransform,
  LabelPaperOrientation,
  LabelPaperPresetId,
  LabelPaperSpec,
  LabelPrintMarginsMm,
} from './types'
import { resetTransform, roundMm, sanitizeTransform } from './geometry'

const CALIBRATION_V2_PREFIX = 'itad-label-print-calibration-v2'
const CALIBRATION_V1_PREFIX = 'itad-label-print-calibration-v1'

export type LabelCalibrationProfileV2 = {
  schemaVersion: 2 | 3 | 4
  printerId: string
  paperWidthMm: number
  paperHeightMm: number
  dpi: number
  transform: LabelContentTransform
  marginsMm?: LabelPrintMarginsMm
  contentScale?: number
  paperOrientation?: LabelPaperOrientation
  paperPresetId?: LabelPaperPresetId
  contentWidthMm?: number
  contentHeightMm?: number
  lockAspectRatio?: boolean
  naturalContentWidthMm?: number
  naturalContentHeightMm?: number
  workspacePaddingMm?: import('./types').LabelWorkspacePaddingMm
  workspaceWidthMm?: number
  workspaceHeightMm?: number
  confirmedPaperWidthMm?: number
  confirmedPaperHeightMm?: number
  paperFormatConfirmed?: boolean
  /** v3: centro en mm desde esquina del papel */
  coordinateSystem?: 'absolute-center'
  updatedAt: string
}

type LegacyCalibrationV1 = {
  offsetXmm?: number
  offsetYmm?: number
  extraRotateDeg?: number
}

export function labelCalibrationStorageKeyV2(printerId: string): string {
  return `${CALIBRATION_V2_PREFIX}:${printerId}`
}

function labelCalibrationStorageKeyV1(printerId: string): string {
  return `${CALIBRATION_V1_PREFIX}:${printerId}`
}

export function defaultTransformForProfile(options: {
  baseRotationDeg: number
  paperWidthMm: number
  paperHeightMm: number
  marginsMm?: LabelPrintMarginsMm
}): LabelContentTransform {
  const paper: LabelPaperSpec = {
    widthMm: options.paperWidthMm,
    heightMm: options.paperHeightMm,
    dpi: 203,
  }
  return resetTransform(paper, options.baseRotationDeg, options.marginsMm)
}

function migrateOffsetToAbsoluteCenter(
  transform: LabelContentTransform,
  paperWidthMm: number,
  paperHeightMm: number
): LabelContentTransform {
  const cx = paperWidthMm / 2
  const cy = paperHeightMm / 2
  return {
    ...transform,
    positionXmm: roundMm(cx + transform.positionXmm),
    positionYmm: roundMm(cy + transform.positionYmm),
  }
}

export function loadLabelCalibrationProfile(
  printerId: string,
  defaults: {
    baseRotationDeg: number
    paperWidthMm: number
    paperHeightMm: number
    dpi: number
  }
): LabelCalibrationProfileV2 {
  if (typeof window === 'undefined') {
    return buildDefaultProfile(printerId, defaults)
  }
  const v2Raw = window.localStorage.getItem(labelCalibrationStorageKeyV2(printerId))
  if (v2Raw) {
    try {
      const parsed = JSON.parse(v2Raw) as LabelCalibrationProfileV2
      if ((parsed.schemaVersion === 2 || parsed.schemaVersion === 3) && parsed.transform) {
        let profile = normalizeProfile(parsed, printerId, defaults)
        if (parsed.schemaVersion === 2 && parsed.coordinateSystem !== 'absolute-center') {
          profile = {
            ...profile,
            schemaVersion: 3,
            coordinateSystem: 'absolute-center',
            transform: migrateOffsetToAbsoluteCenter(
              profile.transform,
              defaults.paperWidthMm,
              defaults.paperHeightMm
            ),
          }
          saveLabelCalibrationProfile(profile)
        }
        const paper: LabelPaperSpec = {
          widthMm: profile.paperWidthMm,
          heightMm: profile.paperHeightMm,
          dpi: profile.dpi,
        }
        profile.marginsMm = sanitizeMargins(
          paper,
          profile.marginsMm ?? defaultMarginsForPrinter(printerId)
        )
        profile.contentScale = sanitizeContentScale(profile.contentScale ?? 1)
        profile.paperOrientation =
          profile.paperOrientation ?? orientationFromDimensions(paper.widthMm, paper.heightMm)
        profile.transform = sanitizeTransform(paper, profile.transform)
        if (profile.schemaVersion < 4) {
          profile.schemaVersion = 4
          saveLabelCalibrationProfile(profile)
        }
        return profile
      }
    } catch {
      /* fall through */
    }
  }
  const v1Raw = window.localStorage.getItem(labelCalibrationStorageKeyV1(printerId))
  if (v1Raw) {
    try {
      const legacy = JSON.parse(v1Raw) as LegacyCalibrationV1
      const profile = buildDefaultProfile(printerId, defaults)
      profile.transform = migrateOffsetToAbsoluteCenter(
        {
          positionXmm: Number(legacy.offsetXmm) || 0,
          positionYmm: Number(legacy.offsetYmm) || 0,
          baseRotationDeg: defaults.baseRotationDeg,
          fineRotationDeg: Number(legacy.extraRotateDeg) || 0,
        },
        defaults.paperWidthMm,
        defaults.paperHeightMm
      )
      profile.schemaVersion = 3
      saveLabelCalibrationProfile(profile)
      return profile
    } catch {
      /* fall through */
    }
  }
  return buildDefaultProfile(printerId, defaults)
}

export function saveLabelCalibrationProfile(profile: LabelCalibrationProfileV2) {
  if (typeof window === 'undefined') return
  const next: LabelCalibrationProfileV2 = {
    ...profile,
    schemaVersion: 4,
    coordinateSystem: 'absolute-center',
    updatedAt: new Date().toISOString(),
  }
  window.localStorage.setItem(
    labelCalibrationStorageKeyV2(profile.printerId),
    JSON.stringify(next)
  )
}

function buildDefaultProfile(
  printerId: string,
  defaults: {
    baseRotationDeg: number
    paperWidthMm: number
    paperHeightMm: number
    dpi: number
  }
): LabelCalibrationProfileV2 {
  const layout = buildDefaultLabelPrintLayout({
    printerId,
    paperWidthMm: defaults.paperWidthMm,
    paperHeightMm: defaults.paperHeightMm,
    dpi: defaults.dpi,
    baseRotationDeg: defaults.baseRotationDeg,
  })
  return {
    schemaVersion: 4,
    coordinateSystem: 'absolute-center',
    printerId,
    paperWidthMm: layout.paperWidthMm,
    paperHeightMm: layout.paperHeightMm,
    dpi: layout.dpi,
    paperOrientation: layout.paperOrientation,
    paperPresetId: layout.paperPresetId,
    marginsMm: layout.marginsMm,
    contentScale: layout.contentScale,
    contentWidthMm: layout.contentWidthMm,
    contentHeightMm: layout.contentHeightMm,
    lockAspectRatio: layout.lockAspectRatio,
    naturalContentWidthMm: layout.naturalContentWidthMm,
    naturalContentHeightMm: layout.naturalContentHeightMm,
    workspacePaddingMm: layout.workspacePaddingMm ?? defaultWorkspacePadding(),
    workspaceWidthMm: layout.workspaceWidthMm,
    workspaceHeightMm: layout.workspaceHeightMm,
    confirmedPaperWidthMm: layout.confirmedPaperWidthMm,
    confirmedPaperHeightMm: layout.confirmedPaperHeightMm,
    paperFormatConfirmed: layout.paperFormatConfirmed,
    transform: layout.transform,
    updatedAt: new Date().toISOString(),
  }
}

function normalizeProfile(
  raw: LabelCalibrationProfileV2,
  printerId: string,
  defaults: {
    baseRotationDeg: number
    paperWidthMm: number
    paperHeightMm: number
    dpi: number
  }
): LabelCalibrationProfileV2 {
  const t = raw.transform
  const paper: LabelPaperSpec = {
    widthMm: raw.paperWidthMm || defaults.paperWidthMm,
    heightMm: raw.paperHeightMm || defaults.paperHeightMm,
    dpi: raw.dpi || defaults.dpi,
  }
  const marginsMm = sanitizeMargins(
    paper,
    raw.marginsMm ?? defaultMarginsForPrinter(printerId)
  )
  return {
    schemaVersion: raw.schemaVersion === 4 ? 4 : raw.schemaVersion === 3 ? 3 : 2,
    printerId,
    paperWidthMm: paper.widthMm,
    paperHeightMm: paper.heightMm,
    dpi: paper.dpi,
    marginsMm,
    contentScale: sanitizeContentScale(raw.contentScale ?? 1),
    paperOrientation: raw.paperOrientation ?? orientationFromDimensions(paper.widthMm, paper.heightMm),
    paperPresetId: raw.paperPresetId ?? 'custom',
    contentWidthMm: Number(raw.contentWidthMm) || 0,
    contentHeightMm: Number(raw.contentHeightMm) || 0,
    lockAspectRatio: raw.lockAspectRatio !== false,
    naturalContentWidthMm: Number(raw.naturalContentWidthMm) || 0,
    naturalContentHeightMm: Number(raw.naturalContentHeightMm) || 0,
    transform: {
      positionXmm: Number(t.positionXmm) || 0,
      positionYmm: Number(t.positionYmm) || 0,
      baseRotationDeg: Number(t.baseRotationDeg) ?? defaults.baseRotationDeg,
      fineRotationDeg: Number(t.fineRotationDeg) || 0,
    },
    workspacePaddingMm: sanitizeWorkspacePadding(raw.workspacePaddingMm),
    workspaceWidthMm: Number(raw.workspaceWidthMm) || 0,
    workspaceHeightMm: Number(raw.workspaceHeightMm) || 0,
    confirmedPaperWidthMm: Number(raw.confirmedPaperWidthMm) || paper.widthMm,
    confirmedPaperHeightMm: Number(raw.confirmedPaperHeightMm) || paper.heightMm,
    paperFormatConfirmed: raw.paperFormatConfirmed !== false,
    updatedAt: raw.updatedAt || new Date().toISOString(),
  }
}