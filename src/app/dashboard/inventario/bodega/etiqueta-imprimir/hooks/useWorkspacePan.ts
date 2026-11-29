'use client'

import { useCallback, useRef } from 'react'

export function useWorkspacePan() {
  const panRef = useRef<{
    startX: number
    startY: number
    scrollLeft: number
    scrollTop: number
    el: HTMLElement
  } | null>(null)

  const onViewportPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const panMode = e.button === 1 || (e.button === 0 && (e.altKey || e.shiftKey))
    if (!panMode) return false
    const el = e.currentTarget
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
      el,
    }
    el.setPointerCapture(e.pointerId)
    return true
  }, [])

  const onViewportPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const pan = panRef.current
    if (!pan) return
    pan.el.scrollLeft = pan.scrollLeft - (e.clientX - pan.startX)
    pan.el.scrollTop = pan.scrollTop - (e.clientY - pan.startY)
  }, [])

  const onViewportPointerUp = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!panRef.current) return
    panRef.current = null
    e.currentTarget.releasePointerCapture(e.pointerId)
  }, [])

  const isPanning = useCallback(() => panRef.current !== null, [])

  return {
    onViewportPointerDown,
    onViewportPointerMove,
    onViewportPointerUp,
    isPanning,
  }
}