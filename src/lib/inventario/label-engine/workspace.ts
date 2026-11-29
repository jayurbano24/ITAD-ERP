import { roundMm } from './geometry'
import { CSS_PX_PER_MM, type LabelPrintLayout, type LabelWorkspacePaddingMm } from './types'

export const DEFAULT_WORKSPACE_PADDING_MM = 25
export const WORKSPACE_MIN_EXTRA_MM = 5
export const WORKSPACE_MAX_OUTER_MM = 400

export function defaultWorkspacePadding(): LabelWorkspacePaddingMm {
  return {
    topMm: DEFAULT_WORKSPACE_PADDING_MM,
    rightMm: DEFAULT_WORKSPACE_PADDING_MM,
    bottomMm: DEFAULT_WORKSPACE_PADDING_MM,
    leftMm: DEFAULT_WORKSPACE_PADDING_MM,
  }
}

export function sanitizeWorkspacePadding(
  input?: Partial<LabelWorkspacePaddingMm> | null
): LabelWorkspacePaddingMm {
  const d = defaultWorkspacePadding()
  const v = (n: unknown, fallback: number) => {
    const x = Number(n)
    return Number.isFinite(x) && x >= 0 && x <= 250 ? roundMm(x) : fallback
  }
  return {
    topMm: v(input?.topMm, d.topMm),
    rightMm: v(input?.rightMm, d.rightMm),
    bottomMm: v(input?.bottomMm, d.bottomMm),
    leftMm: v(input?.leftMm, d.leftMm),
  }
}

/** Recuadro gris exterior (`label-workspace`). Independiente del papel y del diseño. */
export function workspaceSizeMm(layout: LabelPrintLayout): {
  widthMm: number
  heightMm: number
  padding: LabelWorkspacePaddingMm
} {
  const padding = sanitizeWorkspacePadding(layout.workspacePaddingMm)
  const explicitW = Number(layout.workspaceWidthMm)
  const explicitH = Number(layout.workspaceHeightMm)
  if (explicitW > layout.paperWidthMm && explicitH > layout.paperHeightMm) {
    return {
      widthMm: roundMm(Math.min(WORKSPACE_MAX_OUTER_MM, explicitW)),
      heightMm: roundMm(Math.min(WORKSPACE_MAX_OUTER_MM, explicitH)),
      padding: paddingFromOuterSize(layout, explicitW, explicitH, padding),
    }
  }
  return {
    widthMm: roundMm(padding.leftMm + layout.paperWidthMm + padding.rightMm),
    heightMm: roundMm(padding.topMm + layout.paperHeightMm + padding.bottomMm),
    padding,
  }
}

function paddingFromOuterSize(
  layout: LabelPrintLayout,
  outerW: number,
  outerH: number,
  anchor: LabelWorkspacePaddingMm
): LabelWorkspacePaddingMm {
  const w = Math.max(minWorkspaceWidthMm(layout, anchor), outerW)
  const h = Math.max(minWorkspaceHeightMm(layout, anchor), outerH)
  return {
    topMm: anchor.topMm,
    leftMm: anchor.leftMm,
    rightMm: roundMm(Math.max(WORKSPACE_MIN_EXTRA_MM, w - layout.paperWidthMm - anchor.leftMm)),
    bottomMm: roundMm(Math.max(WORKSPACE_MIN_EXTRA_MM, h - layout.paperHeightMm - anchor.topMm)),
  }
}

export function minWorkspaceWidthMm(layout: LabelPrintLayout, padding?: LabelWorkspacePaddingMm): number {
  const p = sanitizeWorkspacePadding(padding ?? layout.workspacePaddingMm)
  return roundMm(layout.paperWidthMm + p.leftMm + WORKSPACE_MIN_EXTRA_MM)
}

export function minWorkspaceHeightMm(layout: LabelPrintLayout, padding?: LabelWorkspacePaddingMm): number {
  const p = sanitizeWorkspacePadding(padding ?? layout.workspacePaddingMm)
  return roundMm(layout.paperHeightMm + p.topMm + WORKSPACE_MIN_EXTRA_MM)
}

export function workspaceViewportCssPx(layout: LabelPrintLayout): {
  widthPx: number
  heightPx: number
  widthMm: number
  heightMm: number
  padding: LabelWorkspacePaddingMm
  paperOffsetXPx: number
  paperOffsetYPx: number
} {
  const size = workspaceSizeMm(layout)
  const widthPx = Math.round(size.widthMm * CSS_PX_PER_MM)
  const heightPx = Math.round(size.heightMm * CSS_PX_PER_MM)
  const paperOffsetXPx = Math.round(size.padding.leftMm * CSS_PX_PER_MM)
  const paperOffsetYPx = Math.round(size.padding.topMm * CSS_PX_PER_MM)
  return {
    widthPx,
    heightPx,
    widthMm: size.widthMm,
    heightMm: size.heightMm,
    padding: size.padding,
    paperOffsetXPx,
    paperOffsetYPx,
  }
}

export function withWorkspaceSize(
  layout: LabelPrintLayout,
  targetWidthMm: number,
  targetHeightMm: number
): LabelPrintLayout {
  const padding = sanitizeWorkspacePadding(layout.workspacePaddingMm)
  const widthMm = roundMm(
    Math.min(WORKSPACE_MAX_OUTER_MM, Math.max(minWorkspaceWidthMm(layout, padding), targetWidthMm))
  )
  const heightMm = roundMm(
    Math.min(WORKSPACE_MAX_OUTER_MM, Math.max(minWorkspaceHeightMm(layout, padding), targetHeightMm))
  )
  const nextPadding = paddingFromOuterSize(layout, widthMm, heightMm, padding)
  return {
    ...layout,
    workspaceWidthMm: widthMm,
    workspaceHeightMm: heightMm,
    workspacePaddingMm: nextPadding,
  }
}

export function setWorkspacePaddingUniform(
  layout: LabelPrintLayout,
  mm: number
): LabelPrintLayout {
  const v = roundMm(Math.max(0, Math.min(250, mm)))
  const padding = { topMm: v, rightMm: v, bottomMm: v, leftMm: v }
  const w = layout.paperWidthMm + padding.leftMm + padding.rightMm
  const h = layout.paperHeightMm + padding.topMm + padding.bottomMm
  return withWorkspaceSize(layout, w, h)
}

/** @deprecated alias */
export function setWorkspaceOuterSize(
  layout: LabelPrintLayout,
  targetWidthMm: number,
  targetHeightMm: number
): LabelPrintLayout {
  return withWorkspaceSize(layout, targetWidthMm, targetHeightMm)
}

export type WorkspaceResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

export function resizeWorkspaceFromHandle(
  layout: LabelPrintLayout,
  handle: WorkspaceResizeHandle,
  start: { widthMm: number; heightMm: number; padding: LabelWorkspacePaddingMm },
  deltaWidthMm: number,
  deltaHeightMm: number
): LabelPrintLayout {
  let { topMm, rightMm, bottomMm, leftMm } = { ...start.padding }
  let widthMm = start.widthMm
  let heightMm = start.heightMm

  const applyW = (d: number) => {
    widthMm = roundMm(widthMm + d)
  }
  const applyH = (d: number) => {
    heightMm = roundMm(heightMm + d)
  }

  if (handle.includes('e')) {
    rightMm = roundMm(rightMm + deltaWidthMm)
    applyW(deltaWidthMm)
  }
  if (handle.includes('w')) {
    leftMm = roundMm(leftMm + deltaWidthMm)
    applyW(deltaWidthMm)
  }
  if (handle.includes('s')) {
    bottomMm = roundMm(bottomMm + deltaHeightMm)
    applyH(deltaHeightMm)
  }
  if (handle.includes('n')) {
    topMm = roundMm(topMm + deltaHeightMm)
    applyH(deltaHeightMm)
  }

  const clampedPadding: LabelWorkspacePaddingMm = {
    topMm: Math.max(0, topMm),
    leftMm: Math.max(0, leftMm),
    rightMm: Math.max(WORKSPACE_MIN_EXTRA_MM, rightMm),
    bottomMm: Math.max(WORKSPACE_MIN_EXTRA_MM, bottomMm),
  }
  const next = withWorkspaceSize(
    { ...layout, workspacePaddingMm: clampedPadding },
    widthMm,
    heightMm
  )
  return next
}

export function expandWorkspaceHorizontal(layout: LabelPrintLayout, extraMm = 10): LabelPrintLayout {
  const ws = workspaceSizeMm(layout)
  return withWorkspaceSize(layout, ws.widthMm + extraMm, ws.heightMm)
}

export function expandWorkspaceVertical(layout: LabelPrintLayout, extraMm = 10): LabelPrintLayout {
  const ws = workspaceSizeMm(layout)
  return withWorkspaceSize(layout, ws.widthMm, ws.heightMm + extraMm)
}

export function maximizeWorkspaceSurface(layout: LabelPrintLayout): LabelPrintLayout {
  const pad = 60
  return withWorkspaceSize(
    layout,
    layout.paperWidthMm + pad * 2,
    layout.paperHeightMm + pad * 2
  )
}

export function resetWorkspaceDimensions(layout: LabelPrintLayout): LabelPrintLayout {
  return setWorkspacePaddingUniform(layout, DEFAULT_WORKSPACE_PADDING_MM)
}

/** Tras editar padding manualmente, recalcula ancho/alto explícitos del lienzo gris. */
export function syncWorkspaceDimensions(layout: LabelPrintLayout): LabelPrintLayout {
  const derived = workspaceSizeMm({
    ...layout,
    workspaceWidthMm: 0,
    workspaceHeightMm: 0,
  })
  return {
    ...layout,
    workspacePaddingMm: derived.padding,
    workspaceWidthMm: derived.widthMm,
    workspaceHeightMm: derived.heightMm,
  }
}