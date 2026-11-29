'use client'

import { useCallback, useRef } from 'react'
import {
  resizeWorkspaceFromHandle,
  screenDeltaToPaperMm,
  workspaceSizeMm,
  type WorkspaceResizeHandle,
} from '@/lib/inventario/label-engine'
import type { LabelPrintLayout } from '@/lib/inventario/label-engine'

type UseWorkspaceResizeOptions = {
  getLayout: () => LabelPrintLayout
  onLayout: (next: LabelPrintLayout) => void
  onCommit: () => void
}

export function useWorkspaceResize({ getLayout, onLayout, onCommit }: UseWorkspaceResizeOptions) {
  const resizeRef = useRef<{
    handle: WorkspaceResizeHandle
    startX: number
    startY: number
    start: ReturnType<typeof workspaceSizeMm>
  } | null>(null)

  const onHandlePointerDown = useCallback(
    (handle: WorkspaceResizeHandle, e: React.PointerEvent<HTMLElement>) => {
      e.stopPropagation()
      e.preventDefault()
      if (e.button !== 0) return
      const layout = getLayout()
      resizeRef.current = {
        handle,
        startX: e.clientX,
        startY: e.clientY,
        start: workspaceSizeMm(layout),
      }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    [getLayout]
  )

  const onHandlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>, workspaceEl: HTMLElement | null) => {
      const r = resizeRef.current
      if (!r || !workspaceEl) return
      const rect = workspaceEl.getBoundingClientRect()
      if (rect.width < 8 || rect.height < 8) return
      const dxMm = screenDeltaToPaperMm(e.clientX - r.startX, rect.width, r.start.widthMm)
      const dyMm = screenDeltaToPaperMm(e.clientY - r.startY, rect.height, r.start.heightMm)
      let deltaWidthMm = 0
      let deltaHeightMm = 0
      const h = r.handle
      if (h.includes('e')) deltaWidthMm += dxMm
      if (h.includes('w')) deltaWidthMm -= dxMm
      if (h.includes('s')) deltaHeightMm += dyMm
      if (h.includes('n')) deltaHeightMm -= dyMm
      const layout = getLayout()
      const next = resizeWorkspaceFromHandle(layout, h, r.start, deltaWidthMm, deltaHeightMm)
      onLayout(next)
    },
    [getLayout, onLayout]
  )

  const onHandlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (resizeRef.current) onCommit()
      resizeRef.current = null
      e.currentTarget.releasePointerCapture(e.pointerId)
    },
    [onCommit]
  )

  const isResizing = useCallback(() => resizeRef.current !== null, [])

  return { onHandlePointerDown, onHandlePointerMove, onHandlePointerUp, isResizing }
}