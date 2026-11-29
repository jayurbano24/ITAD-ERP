'use client'

import { useCallback, useRef } from 'react'
import { screenDeltaToPaperMm, syncScaleFromContentWidth } from '@/lib/inventario/label-engine'
import type { LabelPrintLayout } from '@/lib/inventario/label-engine'

type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

type UseLabelResizeOptions = {
  paperWidthMm: number
  paperHeightMm: number
  getLayout: () => LabelPrintLayout
  onLayout: (next: LabelPrintLayout) => void
  onCommit: () => void
}

export function useLabelResize({
  paperWidthMm,
  paperHeightMm,
  getLayout,
  onLayout,
  onCommit,
}: UseLabelResizeOptions) {
  const resizeRef = useRef<{
    handle: HandleId
    startX: number
    startY: number
    startWidth: number
    layout: LabelPrintLayout
  } | null>(null)

  const onHandlePointerDown = useCallback(
    (handle: HandleId, e: React.PointerEvent<HTMLElement>) => {
      e.stopPropagation()
      if (e.button !== 0) return
      const layout = getLayout()
      const w =
        layout.contentWidthMm > 0.5
          ? layout.contentWidthMm
          : (layout.naturalContentWidthMm || 25) * layout.contentScale
      resizeRef.current = {
        handle,
        startX: e.clientX,
        startY: e.clientY,
        startWidth: w,
        layout,
      }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    [getLayout]
  )

  const onHandlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>, previewEl: HTMLElement | null) => {
      const r = resizeRef.current
      if (!r || !previewEl) return
      const rect = previewEl.getBoundingClientRect()
      if (rect.width < 8) return
      const dxMm = screenDeltaToPaperMm(e.clientX - r.startX, rect.width, paperWidthMm)
      const dyMm = screenDeltaToPaperMm(e.clientY - r.startY, rect.height, paperHeightMm)
      let delta = dxMm
      if (r.handle === 'n' || r.handle === 's') {
        delta = dyMm
      } else if (r.handle.includes('w')) {
        delta = -dxMm
      }
      const nextWidth = Math.max(5, r.startWidth + delta * 2)
      const sync = syncScaleFromContentWidth(r.layout, nextWidth)
      onLayout({
        ...r.layout,
        ...sync,
      })
    },
    [onLayout, paperWidthMm]
  )

  const onHandlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (resizeRef.current) onCommit()
      resizeRef.current = null
      e.currentTarget.releasePointerCapture(e.pointerId)
    },
    [onCommit]
  )

  return { onHandlePointerDown, onHandlePointerMove, onHandlePointerUp }
}