'use client'

import type { DomTransformDiagnostics } from '@/lib/inventario/label-engine/transform'
import type { LabelContentTransform } from '@/lib/inventario/label-engine'

type LabelGeometryDebugProps = {
  transform: LabelContentTransform
  dom: DomTransformDiagnostics | null
}

export default function LabelGeometryDebug({ transform, dom }: LabelGeometryDebugProps) {
  if (process.env.NODE_ENV === 'production') return null
  return (
    <details data-testid="label-geo-debug" className="rounded-lg border border-rose-300 bg-rose-50/90 p-2 text-[10px] font-mono text-rose-950" open>
      <summary className="cursor-pointer font-bold text-xs text-rose-800">Diagnóstico geométrico (dev)</summary>
      <div className="mt-2 space-y-1">
        <p>
          React X/Y: {transform.positionXmm} / {transform.positionYmm} · base {transform.baseRotationDeg} · fino{' '}
          {transform.fineRotationDeg}
        </p>
        {dom ? (
          <>
            <p>
              capas: {dom.layerStatus} · applySucceeded: {String(dom.applySucceeded)}
            </p>
            <p>
              inline left/top: {dom.positionInlineLeft} / {dom.positionInlineTop}
            </p>
            <p>inline pos transform: {dom.positionInlineTransform}</p>
            <p>inline rot transform: {dom.rotateInlineTransform}</p>
            <p>
              computed left/top: {dom.computedPositionLeft} / {dom.computedPositionTop}
            </p>
            <p>computed pos matrix: {dom.computedPositionTransform}</p>
            <p>computed rot matrix: {dom.computedRotateTransform}</p>
            <p>
              position rect: {dom.positionRect.w.toFixed(1)}×{dom.positionRect.h.toFixed(1)} px @ (
              {dom.positionRect.x.toFixed(1)}, {dom.positionRect.y.toFixed(1)})
            </p>
            <p>
              paper rect: {dom.paperRect.w.toFixed(1)}×{dom.paperRect.h.toFixed(1)} px
            </p>
          </>
        ) : (
          <p className="text-amber-800">Sin lectura DOM (iframe sin capas o apply falló).</p>
        )}
      </div>
    </details>
  )
}