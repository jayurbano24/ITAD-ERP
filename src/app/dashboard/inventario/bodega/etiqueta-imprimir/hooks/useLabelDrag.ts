'use client'

import { useCallback, useRef } from 'react'
import { nudgePaperSpace, roundMm, screenDeltaToPaperMm } from '@/lib/inventario/label-engine'
import type { LabelContentTransform } from '@/lib/inventario/label-engine'

type UseLabelDragOptions = {
  paperWidthMm: number
  paperHeightMm: number
  getTransform: () => LabelContentTransform
  onTransform: (next: LabelContentTransform) => void
  onCommit: () => void
}

export function useLabelDrag({
  paperWidthMm,
  paperHeightMm,
  getTransform,
  onTransform,
  onCommit,
}: UseLabelDragOptions) {
  const dragRef = useRef<{ startX: number; startY: number; base: LabelContentTransform } | null>(null)

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || e.altKey || e.shiftKey) return
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        base: { ...getTransform() },
      }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    [getTransform]
  )

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>, previewEl: HTMLElement | null) => {
      const drag = dragRef.current
      if (!drag || !previewEl) return
      const rect = previewEl.getBoundingClientRect()
      if (rect.width < 8 || rect.height < 8) return
      const dxMm = screenDeltaToPaperMm(e.clientX - drag.startX, rect.width, paperWidthMm)
      const dyMm = screenDeltaToPaperMm(e.clientY - drag.startY, rect.height, paperHeightMm)
      const next = nudgePaperSpace(drag.base, dxMm, dyMm)
      onTransform({
        ...next,
        positionXmm: roundMm(next.positionXmm),
        positionYmm: roundMm(next.positionYmm),
      })
    },
    [onTransform, paperHeightMm, paperWidthMm]
  )

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (dragRef.current) onCommit()
      dragRef.current = null
      e.currentTarget.releasePointerCapture(e.pointerId)
    },
    [onCommit]
  )

  return { onPointerDown, onPointerMove, onPointerUp, isDragging: () => dragRef.current !== null }
}