'use client'

import type { RefObject } from 'react'
import {
  CSS_PX_PER_MM,
  effectiveContentScaleFromLayout,
  paperViewportCssPx,
  printableRect,
  sanitizeMargins,
  workspaceSizeMm,
  type LabelPaperSpec,
  type LabelPrintLayout,
  type RotatedBoundsMm,
} from '@/lib/inventario/label-engine'
import LabelWorkspaceToolbar from './LabelWorkspaceToolbar'

type LabelPhysicalPreviewProps = {
  paper: LabelPaperSpec
  layout: LabelPrintLayout
  selectionBounds: RotatedBoundsMm
  iframeDocKey: string
  iframeHtml: string
  onIframeLoad: () => void
  viewportRef: RefObject<HTMLDivElement | null>
  workspaceRef: RefObject<HTMLDivElement | null>
  paperRef: RefObject<HTMLDivElement | null>
  iframeRef: RefObject<HTMLIFrameElement | null>
  overflowWarning: boolean
  designOutsidePaper: boolean
  effectiveRotationDeg: number
  positionXmm: number
  positionYmm: number
  visualZoom?: number
  showGrid?: boolean
  onVisualZoomChange: (z: number) => void
  onShowGridChange: (v: boolean) => void
  onFitScreen: () => void
  onCenterPaper: () => void
  onCenterDesign: () => void
  onExpandWorkspace: () => void
  onFullscreen: () => void
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void
  onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void
  onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void
  onViewportPointerDown: (e: React.PointerEvent<HTMLDivElement>) => boolean
  onViewportPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void
  onViewportPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void
  onResizeHandleDown: (
    handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w',
    e: React.PointerEvent<HTMLElement>
  ) => void
  onWorkspaceResizeHandleDown: (
    handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w',
    e: React.PointerEvent<HTMLElement>
  ) => void
  onPaperResizeHandleDown: (
    handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w',
    e: React.PointerEvent<HTMLElement>
  ) => void
}

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const
const DEFAULT_VISUAL_ZOOM = 1.25

function safeVisualZoom(value: number | undefined): number {
  return Number.isFinite(value) && (value as number) > 0 ? (value as number) : DEFAULT_VISUAL_ZOOM
}

export default function LabelPhysicalPreview({
  paper,
  layout,
  selectionBounds,
  iframeDocKey,
  iframeHtml,
  onIframeLoad,
  viewportRef,
  workspaceRef,
  paperRef,
  iframeRef,
  overflowWarning,
  designOutsidePaper,
  effectiveRotationDeg,
  positionXmm,
  positionYmm,
  visualZoom: visualZoomProp,
  showGrid = true,
  onVisualZoomChange,
  onShowGridChange,
  onFitScreen,
  onCenterPaper,
  onCenterDesign,
  onExpandWorkspace,
  onFullscreen,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onViewportPointerDown,
  onViewportPointerMove,
  onViewportPointerUp,
  onResizeHandleDown,
  onWorkspaceResizeHandleDown,
  onPaperResizeHandleDown,
}: LabelPhysicalPreviewProps) {
  const zoom = safeVisualZoom(visualZoomProp)
  const { widthPx: paperWidthPx, heightPx: paperHeightPx } = paperViewportCssPx(paper)
  const ws = workspaceSizeMm(layout)
  const workspaceWidthPx = Math.round(ws.widthMm * CSS_PX_PER_MM)
  const workspaceHeightPx = Math.round(ws.heightMm * CSS_PX_PER_MM)
  const paperOffsetXPx = Math.round(ws.padding.leftMm * CSS_PX_PER_MM)
  const paperOffsetYPx = Math.round(ws.padding.topMm * CSS_PX_PER_MM)
  const pxPerMm = paperWidthPx / paper.widthMm

  const scaledW = Math.round(workspaceWidthPx * zoom)
  const scaledH = Math.round(workspaceHeightPx * zoom)

  const m = sanitizeMargins(paper, layout.marginsMm)
  const area = printableRect(paper, m)
  const insetTop = paperOffsetYPx + (m.topMm / paper.heightMm) * paperHeightPx
  const insetLeft = paperOffsetXPx + (m.leftMm / paper.widthMm) * paperWidthPx
  const insetWidth = (area.widthMm / paper.widthMm) * paperWidthPx
  const insetHeight = (area.heightMm / paper.heightMm) * paperHeightPx
  const contentScale = effectiveContentScaleFromLayout(layout)

  const selLeftPx = paperOffsetXPx + selectionBounds.minXMm * pxPerMm
  const selTopPx = paperOffsetYPx + selectionBounds.minYMm * pxPerMm
  const selWidthPx = (selectionBounds.maxXMm - selectionBounds.minXMm) * pxPerMm
  const selHeightPx = (selectionBounds.maxYMm - selectionBounds.minYMm) * pxPerMm

  const gridBg = showGrid
    ? {
        backgroundImage: `
          linear-gradient(to right, rgba(100,116,139,0.22) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(100,116,139,0.22) 1px, transparent 1px)
        `,
        backgroundSize: `${5 * pxPerMm}px ${5 * pxPerMm}px`,
        backgroundColor: '#e2e8f0',
      }
    : { backgroundColor: '#e2e8f0' }

  return (
    <div className="w-full space-y-1.5">
      <LabelWorkspaceToolbar
        visualZoom={zoom}
        showGrid={showGrid}
        onZoomIn={() => onVisualZoomChange(Math.min(3, zoom + 0.15))}
        onZoomOut={() => onVisualZoomChange(Math.max(0.35, zoom - 0.15))}
        onFitScreen={onFitScreen}
        onCenterPaper={onCenterPaper}
        onCenterDesign={onCenterDesign}
        onExpandWorkspace={onExpandWorkspace}
        onToggleGrid={() => onShowGridChange(!showGrid)}
        onFullscreen={onFullscreen}
      />
      {overflowWarning ? (
        <p className="text-xs font-semibold text-amber-900 bg-amber-100 border border-amber-300 rounded-lg px-2 py-1.5 text-center">
          El contenido excede el área imprimible ({area.widthMm}×{area.heightMm} mm). Riesgo de recorte
          al imprimir.
        </p>
      ) : null}
      {designOutsidePaper ? (
        <p className="text-xs font-semibold text-red-900 bg-red-50 border border-red-300 rounded-lg px-2 py-1.5 text-center">
          El diseño está completamente fuera del papel físico. La impresión está bloqueada.
        </p>
      ) : null}
      <p className="text-[10px] text-center text-slate-500">
        Lienzo {ws.widthMm}×{ws.heightMm} mm · Papel {paper.widthMm}×{paper.heightMm} mm · Centro diseño X{' '}
        {positionXmm} / Y {positionYmm} mm · rot. {effectiveRotationDeg}° · impresión{' '}
        {Math.round(contentScale * 100)} % · zoom pantalla ×{zoom.toFixed(2)} (Alt+arrastre = pan)
      </p>
      <div
        ref={viewportRef}
        data-testid="label-workspace-viewport"
        className="mx-auto max-h-[min(70vh,520px)] w-full overflow-auto rounded-lg border border-slate-300 bg-slate-200/60"
        onPointerDown={(e) => {
          if (onViewportPointerDown(e)) return
        }}
        onPointerMove={onViewportPointerMove}
        onPointerUp={onViewportPointerUp}
        onPointerCancel={onViewportPointerUp}
      >
        <div className="mx-auto" style={{ width: scaledW, height: scaledH, minWidth: scaledW }}>
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
              width: workspaceWidthPx,
              height: workspaceHeightPx,
            }}
          >
            <div
              ref={workspaceRef}
              data-testid="label-workspace"
              className="relative cursor-grab overflow-visible active:cursor-grabbing"
              style={{
                width: workspaceWidthPx,
                height: workspaceHeightPx,
                ...gridBg,
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <iframe
                key={iframeDocKey}
                ref={iframeRef}
                title="Vista de etiqueta"
                className="pointer-events-none absolute left-0 top-0 block border-0"
                width={workspaceWidthPx}
                height={workspaceHeightPx}
                style={{ width: workspaceWidthPx, height: workspaceHeightPx, overflow: 'visible' }}
                srcDoc={iframeHtml}
                onLoad={onIframeLoad}
                data-testid="label-preview-iframe"
              />
              <div
                ref={paperRef}
                data-testid="label-paper-viewport"
                data-layer="label-paper"
                title="Papel físico — arrastre las asas oscuras del borde"
                className="pointer-events-none absolute overflow-visible border-2 border-slate-800 bg-white/10 shadow-inner"
                style={{
                  left: paperOffsetXPx,
                  top: paperOffsetYPx,
                  width: paperWidthPx,
                  height: paperHeightPx,
                  boxSizing: 'border-box',
                }}
              />
              {HANDLES.map((h) => (
                <button
                  key={`paper-${h}`}
                  type="button"
                  data-testid={`label-paper-resize-${h}`}
                  className="absolute z-[25] h-3 w-3 rounded-sm border-2 border-white bg-slate-800 shadow pointer-events-auto"
                  style={handleStylePx(
                    h,
                    paperOffsetXPx,
                    paperOffsetYPx,
                    paperWidthPx,
                    paperHeightPx
                  )}
                  onPointerDown={(e) => onPaperResizeHandleDown(h, e)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  aria-label={`Redimensionar papel físico ${h}`}
                />
              ))}
              <div
                data-testid="label-printable-overlay"
                className="pointer-events-none absolute border-2 border-dashed border-emerald-500/90"
                style={{
                  left: insetLeft,
                  top: insetTop,
                  width: insetWidth,
                  height: insetHeight,
                  boxSizing: 'border-box',
                }}
                aria-hidden
              />
              <div
                data-testid="label-selection-frame"
                className="pointer-events-none absolute border border-violet-500/90"
                style={{
                  left: selLeftPx,
                  top: selTopPx,
                  width: selWidthPx,
                  height: selHeightPx,
                }}
              />
              <div
                data-testid="label-workspace-frame"
                className="pointer-events-none absolute inset-0 border-2 border-slate-500/80"
                aria-hidden
              />
              {HANDLES.map((h) => (
                <button
                  key={`ws-${h}`}
                  type="button"
                  data-testid={`label-workspace-resize-${h}`}
                  className="absolute z-30 h-3 w-3 rounded-sm border-2 border-slate-600 bg-slate-100 shadow pointer-events-auto"
                  style={handleStylePx(h, 0, 0, workspaceWidthPx, workspaceHeightPx)}
                  onPointerDown={(e) => onWorkspaceResizeHandleDown(h, e)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  aria-label={`Redimensionar lienzo ${h}`}
                />
              ))}
              {HANDLES.map((h) => (
                <button
                  key={h}
                  type="button"
                  data-testid={`label-resize-${h}`}
                  className="absolute z-20 h-2.5 w-2.5 rounded-sm border border-violet-700 bg-white shadow pointer-events-auto"
                  style={handleStylePx(h, selLeftPx, selTopPx, selWidthPx, selHeightPx)}
                  onPointerDown={(e) => onResizeHandleDown(h, e)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  aria-label={`Redimensionar diseño ${h}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      <p className="text-[10px] text-center text-slate-400">
        Asas grises grandes = lienzo · asas negras = papel físico · violeta = diseño
      </p>
    </div>
  )
}

function handleStylePx(
  handle: (typeof HANDLES)[number],
  left: number,
  top: number,
  w: number,
  h: number
): React.CSSProperties {
  const cx = left + w / 2
  const cy = top + h / 2
  const right = left + w
  const bottom = top + h
  const map: Record<string, { left: number; top: number }> = {
    nw: { left, top },
    n: { left: cx, top },
    ne: { left: right, top },
    e: { left: right, top: cy },
    se: { left: right, top: bottom },
    s: { left: cx, top: bottom },
    sw: { left, top: bottom },
    w: { left, top: cy },
  }
  const p = map[handle]
  return {
    left: p.left,
    top: p.top,
    transform: 'translate(-50%, -50%)',
    cursor: `${handle}-resize`,
  }
}

export function labelPreviewZoomFactor(): number {
  return DEFAULT_VISUAL_ZOOM
}