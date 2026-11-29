'use client'

import { useCallback, useRef } from 'react'
import {
  resizePaperFromHandle,
  screenDeltaToPaperMm,
  workspaceSizeMm,
  type PaperResizeHandle,
  type PaperResizeStart,
} from '@/lib/inventario/label-engine'
import type { LabelPrintLayout } from '@/lib/inventario/label-engine'

type UsePaperResizeOptions = {
  printerId: string
  getLayout: () => LabelPrintLayout
  onLayout: (next: LabelPrintLayout, paperWarning?: string) => void
  onCommit: (committed: LabelPrintLayout) => void
}

export function usePaperResize({ printerId, getLayout, onLayout, onCommit }: UsePaperResizeOptions) {
  const resizeRef = useRef<{
    handle: PaperResizeHandle
    startX: number
    startY: number
    start: PaperResizeStart
    lastLayout: LabelPrintLayout
  } | null>(null)

  const onHandlePointerDown = useCallback(
    (handle: PaperResizeHandle, e: React.PointerEvent<HTMLElement>) => {
      e.stopPropagation()
      e.preventDefault()
      if (e.button !== 0) return
      const layout = getLayout()
      const ws = workspaceSizeMm(layout)
      resizeRef.current = {
        handle,
        startX: e.clientX,
        startY: e.clientY,
        start: {
          paperWidthMm: layout.paperWidthMm,
          paperHeightMm: layout.paperHeightMm,
          padding: ws.padding,
        },
        lastLayout: layout,
      }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    [getLayout]
  )

  const onHandlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>, paperEl: HTMLElement | null) => {
      const r = resizeRef.current
      if (!r || !paperEl) return
      const rect = paperEl.getBoundingClientRect()
      if (rect.width < 8 || rect.height < 8) return
      const dxMm = screenDeltaToPaperMm(e.clientX - r.startX, rect.width, r.start.paperWidthMm)
      const dyMm = screenDeltaToPaperMm(e.clientY - r.startY, rect.height, r.start.paperHeightMm)
      let deltaWidthMm = 0
      let deltaHeightMm = 0
      const h = r.handle
      if (h.includes('e')) deltaWidthMm += dxMm
      if (h.includes('w')) deltaWidthMm -= dxMm
      if (h.includes('s')) deltaHeightMm += dyMm
      if (h.includes('n')) deltaHeightMm -= dyMm
      const layout = getLayout()
      const { layout: next, paperWarning } = resizePaperFromHandle(
        layout,
        printerId,
        h,
        r.start,
        deltaWidthMm,
        deltaHeightMm
      )
      r.lastLayout = next
      onLayout(next, paperWarning)
    },
    [getLayout, onLayout, printerId]
  )

  const onHandlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const r = resizeRef.current
      if (r) {
        onCommit(r.lastLayout)
      }
      resizeRef.current = null
      e.currentTarget.releasePointerCapture(e.pointerId)
    },
    [onCommit]
  )

  const isResizing = useCallback(() => resizeRef.current !== null, [])

  return { onHandlePointerDown, onHandlePointerMove, onHandlePointerUp, isResizing }
}