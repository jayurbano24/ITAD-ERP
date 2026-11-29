'use client'

import { Maximize2, Minus, Plus, Scan, Move, Crosshair, LayoutGrid } from 'lucide-react'

type LabelWorkspaceToolbarProps = {
  visualZoom: number
  showGrid: boolean
  onZoomIn: () => void
  onZoomOut: () => void
  onFitScreen: () => void
  onCenterPaper: () => void
  onCenterDesign: () => void
  onExpandWorkspace: () => void
  onToggleGrid: () => void
  onFullscreen: () => void
}

export default function LabelWorkspaceToolbar({
  visualZoom,
  showGrid,
  onZoomIn,
  onZoomOut,
  onFitScreen,
  onCenterPaper,
  onCenterDesign,
  onExpandWorkspace,
  onToggleGrid,
  onFullscreen,
}: LabelWorkspaceToolbarProps) {
  const zoom = Number.isFinite(visualZoom) && visualZoom > 0 ? visualZoom : 1.25
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5"
      data-testid="label-workspace-toolbar"
    >
      <ToolbarBtn title="Alejar" onClick={onZoomOut} testId="label-zoom-out">
        <Minus className="h-3.5 w-3.5" />
      </ToolbarBtn>
      <span className="text-[10px] tabular-nums text-slate-600 min-w-[3rem] text-center">
        ×{zoom.toFixed(2)}
      </span>
      <ToolbarBtn title="Acercar" onClick={onZoomIn} testId="label-zoom-in">
        <Plus className="h-3.5 w-3.5" />
      </ToolbarBtn>
      <ToolbarBtn title="Ajustar lienzo a pantalla" onClick={onFitScreen} testId="label-fit-screen">
        <Scan className="h-3.5 w-3.5" />
      </ToolbarBtn>
      <ToolbarBtn title="Centrar papel" onClick={onCenterPaper} testId="label-center-paper">
        <LayoutGrid className="h-3.5 w-3.5" />
      </ToolbarBtn>
      <ToolbarBtn title="Centrar diseño" onClick={onCenterDesign} testId="label-center-design">
        <Crosshair className="h-3.5 w-3.5" />
      </ToolbarBtn>
      <ToolbarBtn title="Ampliar espacio (+5 mm lateral)" onClick={onExpandWorkspace} testId="label-expand-workspace">
        <Move className="h-3.5 w-3.5" />
      </ToolbarBtn>
      <ToolbarBtn
        title={showGrid ? 'Ocultar cuadrícula' : 'Mostrar cuadrícula'}
        onClick={onToggleGrid}
        testId="label-toggle-grid"
      >
        <span className="text-[9px] font-bold">#</span>
      </ToolbarBtn>
      <ToolbarBtn title="Pantalla completa del lienzo" onClick={onFullscreen} testId="label-fullscreen">
        <Maximize2 className="h-3.5 w-3.5" />
      </ToolbarBtn>
    </div>
  )
}

function ToolbarBtn({
  children,
  title,
  onClick,
  testId,
}: {
  children: React.ReactNode
  title: string
  onClick: () => void
  testId: string
}) {
  return (
    <button
      type="button"
      title={title}
      data-testid={testId}
      onClick={onClick}
      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
    >
      {children}
    </button>
  )
}