/** Especificación física del papel (capa 1). */
export type LabelPaperSpec = {
  widthMm: number
  heightMm: number
  /** Resolución nominal del hardware (p. ej. TSC 203). No altera CSS mm en Chrome. */
  dpi: number
}

export type LabelContentSizeMm = {
  widthMm: number
  heightMm: number
}

/** Capa 2 + 3 — coordenadas de papel y rotación del contenido. */
export type LabelContentTransform = {
  /** Centro geométrico del contenido en mm desde la esquina superior izquierda del papel. */
  positionXmm: number
  /** Centro geométrico del contenido en mm desde la esquina superior izquierda del papel. */
  positionYmm: number
  /** Rotación de perfil / rollo (no editable salvo preset 0/90/180/270). */
  baseRotationDeg: number
  /** Ajuste fino de calibración (±). */
  fineRotationDeg: number
}

/** Márgenes físicos → área imprimible dentro del rollo. */
export type LabelPrintMarginsMm = {
  topMm: number
  rightMm: number
  bottomMm: number
  leftMm: number
}

/** Márgenes exteriores del lienzo de trabajo (solo editor; no afectan @page). */
export type LabelWorkspacePaddingMm = {
  topMm: number
  rightMm: number
  bottomMm: number
  leftMm: number
}

export type LabelPrintableRectMm = {
  offsetXMm: number
  offsetYMm: number
  widthMm: number
  heightMm: number
  centerXmm: number
  centerYmm: number
}

export type LabelPaperOrientation = 'landscape' | 'portrait'

export type LabelPaperPresetId =
  | '50x25'
  | '25x50'
  | '60x40'
  | '70x30'
  | '100x50'
  | '100x100'
  | 'custom'

/** Vista previa + impresión (persistido por perfil de impresora). */
export type LabelPrintLayout = {
  paperWidthMm: number
  paperHeightMm: number
  dpi: number
  paperOrientation: LabelPaperOrientation
  paperPresetId: LabelPaperPresetId
  marginsMm: LabelPrintMarginsMm
  transform: LabelContentTransform
  /** Escala física (1 = 100 %). Sincronizada con contentWidth si hay natural. */
  contentScale: number
  contentWidthMm: number
  contentHeightMm: number
  lockAspectRatio: boolean
  naturalContentWidthMm: number
  naturalContentHeightMm: number
  /** Lienzo exterior (padding alrededor del papel físico). */
  workspacePaddingMm?: LabelWorkspacePaddingMm
  /** Dimensiones explícitas del recuadro gris (`label-workspace`); solo editor. */
  workspaceWidthMm?: number
  workspaceHeightMm?: number
  /** Formato confirmado para impresión (último rollo/driver acordado). */
  confirmedPaperWidthMm?: number
  confirmedPaperHeightMm?: number
  /** false = borrador personalizado; la impresión exige confirmar o validar. */
  paperFormatConfirmed?: boolean
}

export type LabelFitAction =
  | 'fit-printable'
  | 'fit-width'
  | 'fit-height'
  | 'maximize'
  | 'center-printable'
  | 'center-h'
  | 'center-v'
  | 'reset-size'

export type LabelMountStyle = {
  leftMm: string
  topMm: string
  transform: string
  transformOrigin: string
}

export type RotatedBoundsMm = {
  widthMm: number
  heightMm: number
  minXMm: number
  minYMm: number
  maxXMm: number
  maxYMm: number
}

export type LabelTransformOverflow = {
  exceedsPrintableArea: boolean
  bounds: RotatedBoundsMm
}

export const CSS_PX_PER_MM = 96 / 25.4

export const TSC_TE200_DPI = 203

export type LabelNudgeStepMm = 0.1 | 0.5 | 1 | 5

export type LabelAlignMode =
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'center'
  | 'centerH'
  | 'centerV'