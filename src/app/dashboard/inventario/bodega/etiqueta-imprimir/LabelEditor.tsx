'use client'

import { useCallback, useEffect, useState } from 'react'
import { AlignCenter, LayoutGrid, Maximize2, Move, RotateCcw, RotateCw, Sheet } from 'lucide-react'
import {
  LABEL_PAPER_PRESETS,
  alignTransform,
  applyPaperPreset,
  effectiveContentScaleFromLayout,
  marginsPromiseZeroWarning,
  nudgePaperSpace,
  presetAllowedForPrinter,
  printableRect,
  rotateFineBy,
  roundMm,
  sanitizeMargins,
  sanitizeWorkspacePadding,
  setBaseOrientation,
  setWorkspacePaddingUniform,
  workspaceSizeMm,
  syncScaleFromContentWidth,
  TSC_TE200_DRIVER_HINT_MARGINS_MM,
  useFullPrintableMargins,
  type LabelContentSizeMm,
  type LabelContentTransform,
  type LabelFitAction,
  type LabelNudgeStepMm,
  type LabelPaperOrientation,
  type LabelPaperPresetId,
  type LabelPaperSpec,
  type LabelPrintLayout,
  type LabelPrintMarginsMm,
} from '@/lib/inventario/label-engine'
import { effectiveRotationDeg, paperCenterMm } from '@/lib/inventario/label-engine/geometry'

type LabelEditorProps = {
  paper: LabelPaperSpec
  printerId: string
  layout: LabelPrintLayout
  measuredContent: LabelContentSizeMm
  onLayoutChange: (next: LabelPrintLayout) => void
  onTransformChange: (next: LabelContentTransform) => void
  onMarginsChange: (next: LabelPrintLayout['marginsMm']) => void
  onContentScaleChange: (scale: number) => void
  onFitAction: (action: LabelFitAction) => void
  onReset: () => void
  onWorkspacePaddingChange: (padding: LabelPrintLayout['workspacePaddingMm']) => void
  onWorkspaceSizeChange: (widthMm: number, heightMm: number) => void
  onWorkspaceExpandH: () => void
  onWorkspaceExpandV: () => void
  onWorkspaceMaximize: () => void
  onWorkspaceReset: () => void
  onConfirmPaperFormat: () => void
}

const NUDGE_STEPS: LabelNudgeStepMm[] = [0.1, 0.5, 1, 5]

function EditorSection({
  title,
  icon: Icon,
  children,
  defaultOpen = true,
}: {
  title: string
  icon: typeof Sheet
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-lg border border-violet-300/80 bg-white/90 shadow-sm"
    >
      <summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-bold text-violet-950 flex items-center gap-2 [&::-webkit-details-marker]:hidden">
        <Icon className="w-3.5 h-3.5 shrink-0 text-violet-600" />
        {title}
      </summary>
      <div className="border-t border-violet-200/80 px-3 py-2.5 space-y-2">{children}</div>
    </details>
  )
}

function marginField(
  label: string,
  value: number,
  onChange: (v: number) => void,
  testId: string
) {
  return (
    <label className="text-xs">
      {label}
      <input
        type="number"
        min={0}
        step={0.1}
        data-testid={testId}
        value={value}
        onChange={(e) => onChange(roundMm(Number(e.target.value)))}
        className="mt-0.5 w-full rounded border border-violet-300 px-2 py-1.5"
      />
    </label>
  )
}

export default function LabelEditor({
  paper,
  printerId,
  layout,
  measuredContent,
  onLayoutChange,
  onTransformChange,
  onMarginsChange,
  onContentScaleChange,
  onFitAction,
  onReset,
  onWorkspacePaddingChange,
  onWorkspaceSizeChange,
  onWorkspaceExpandH,
  onWorkspaceExpandV,
  onWorkspaceMaximize,
  onWorkspaceReset,
  onConfirmPaperFormat,
}: LabelEditorProps) {
  const [step, setStep] = useState<LabelNudgeStepMm>(1)
  const [customW, setCustomW] = useState(String(layout.paperWidthMm))
  const [customH, setCustomH] = useState(String(layout.paperHeightMm))

  useEffect(() => {
    setCustomW(String(layout.paperWidthMm))
    setCustomH(String(layout.paperHeightMm))
  }, [layout.paperHeightMm, layout.paperWidthMm])
  const transform = layout.transform
  const marginsMm = layout.marginsMm
  const contentScale = effectiveContentScaleFromLayout(layout)
  const contentSize = measuredContent
  const effective = effectiveRotationDeg(transform)
  const safeMargins = sanitizeMargins(paper, marginsMm)
  const printable = printableRect(paper, safeMargins)
  const isTsc = printerId.startsWith('tsc-')
  const zeroMarginWarning = isTsc && marginsPromiseZeroWarning(safeMargins)

  const nudge = useCallback(
    (dx: number, dy: number) => {
      onTransformChange(nudgePaperSpace(transform, dx * step, dy * step))
    },
    [onTransformChange, step, transform]
  )

  const rotateFine = useCallback(
    (deg: number) => onTransformChange(rotateFineBy(transform, deg)),
    [onTransformChange, transform]
  )

  const setOrientation = useCallback(
    (deg: 0 | 90 | 180 | 270) => onTransformChange(setBaseOrientation(transform, deg)),
    [onTransformChange, transform]
  )

  const centerAll = useCallback(() => {
    onTransformChange(
      alignTransform(paper, contentSize, transform, 'center', {
        marginsMm: safeMargins,
        contentScale,
      })
    )
  }, [contentScale, contentSize, onTransformChange, paper, safeMargins, transform])

  const patchMargin = (key: keyof LabelPrintMarginsMm, value: number) => {
    onMarginsChange(sanitizeMargins(paper, { ...marginsMm, [key]: value }))
  }

  const applyTscSuggestedMargins = () => {
    onMarginsChange(sanitizeMargins(paper, { ...TSC_TE200_DRIVER_HINT_MARGINS_MM }))
  }

  const useFullSurface = () => {
    onMarginsChange(useFullPrintableMargins(paper))
  }

  const setPreset = (presetId: LabelPaperPresetId) => {
    if (!presetAllowedForPrinter(printerId, presetId) && presetId !== 'custom') return
    const { layout: next, warning } = applyPaperPreset(layout, printerId, presetId, {
      widthMm: Number(customW) || paper.widthMm,
      heightMm: Number(customH) || paper.heightMm,
    })
    onLayoutChange(next)
    setCustomW(String(next.paperWidthMm))
    setCustomH(String(next.paperHeightMm))
    if (warning && typeof window !== 'undefined') {
      window.console.warn(warning)
    }
  }

  const applyCustomPaper = () => {
    setPreset('custom')
  }

  const setPaperOrientation = (orientation: LabelPaperOrientation) => {
    onLayoutChange({ ...layout, paperOrientation: orientation })
  }

  const setDpi = (dpi: number) => {
    onLayoutChange({ ...layout, dpi: Math.max(96, Math.min(600, Math.round(dpi))) })
  }

  const displayContentW =
    layout.contentWidthMm > 0.5
      ? layout.contentWidthMm
      : (layout.naturalContentWidthMm || contentSize.widthMm) * contentScale
  const displayContentH =
    layout.contentHeightMm > 0.5
      ? layout.contentHeightMm
      : (layout.naturalContentHeightMm || contentSize.heightMm) * contentScale

  const draftW = roundMm(Number(customW) || 0)
  const draftH = roundMm(Number(customH) || 0)
  const paperDraftPending =
    Math.abs(draftW - layout.paperWidthMm) > 0.05 || Math.abs(draftH - layout.paperHeightMm) > 0.05

  return (
    <div className="rounded-xl border border-violet-200 bg-violet-50/95 px-3 py-3 text-sm text-violet-950 space-y-2.5">
      <p className="font-bold text-sm px-1">Propiedades de la etiqueta</p>
      <p className="text-[10px] text-violet-800/90 px-1 leading-snug">
        Activo: {layout.paperWidthMm}×{layout.paperHeightMm} mm · imprimible {printable.widthMm}×
        {printable.heightMm} mm.
      </p>
      {paperDraftPending ? (
        <p className="text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-1 mx-1">
          Hay cambios de papel sin aplicar ({draftW}×{draftH} mm). Pulse «Aplicar tamaño personalizado»
          o se aplicarán al imprimir.
        </p>
      ) : null}
      {layout.paperFormatConfirmed === false ? (
        <div className="text-[11px] font-semibold text-amber-950 bg-amber-50 border border-amber-300 rounded px-2 py-1.5 mx-1 space-y-1.5">
          <p>
            Formato personalizado en edición ({layout.paperWidthMm}×{layout.paperHeightMm} mm).
            Confirmado en perfil: {layout.confirmedPaperWidthMm ?? layout.paperWidthMm}×
            {layout.confirmedPaperHeightMm ?? layout.paperHeightMm} mm.
          </p>
          <button
            type="button"
            data-testid="label-paper-confirm-format"
            className="text-[11px] font-bold rounded border border-amber-500 bg-white px-2 py-1 hover:bg-amber-100"
            onClick={onConfirmPaperFormat}
          >
            Confirmar formato físico
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
      <EditorSection
        title={`0. Lienzo exterior · ${workspaceSizeMm(layout).widthMm}×${workspaceSizeMm(layout).heightMm} mm`}
        icon={LayoutGrid}
        defaultOpen
      >
        <p className="text-[10px] text-violet-800 leading-snug">
          Recuadro gris (<code className="text-[9px]">label-workspace</code>): solo edición. No altera
          impresión ni el diseño violeta.
        </p>
        <label className="text-xs block">
          Ancho lienzo (mm)
          <input
            type="number"
            min={10}
            step={1}
            data-testid="label-workspace-width"
            defaultValue={workspaceSizeMm(layout).widthMm}
            key={`ww-${workspaceSizeMm(layout).widthMm}`}
            onBlur={(e) =>
              onWorkspaceSizeChange(
                roundMm(Number(e.target.value)),
                workspaceSizeMm(layout).heightMm
              )
            }
            className="mt-0.5 w-full rounded border border-violet-300 px-2 py-1.5"
          />
        </label>
        <label className="text-xs block">
          Alto lienzo (mm)
          <input
            type="number"
            min={10}
            step={1}
            data-testid="label-workspace-height"
            defaultValue={workspaceSizeMm(layout).heightMm}
            key={`wh-${workspaceSizeMm(layout).heightMm}`}
            onBlur={(e) =>
              onWorkspaceSizeChange(
                workspaceSizeMm(layout).widthMm,
                roundMm(Number(e.target.value))
              )
            }
            className="mt-0.5 w-full rounded border border-violet-300 px-2 py-1.5"
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid="label-workspace-expand-h"
            className="text-[11px] font-semibold rounded border border-violet-300 px-2 py-1"
            onClick={onWorkspaceExpandH}
          >
            Ampliar H +10
          </button>
          <button
            type="button"
            data-testid="label-workspace-expand-v"
            className="text-[11px] font-semibold rounded border border-violet-300 px-2 py-1"
            onClick={onWorkspaceExpandV}
          >
            Ampliar V +10
          </button>
          <button
            type="button"
            data-testid="label-workspace-maximize"
            className="text-[11px] font-semibold rounded border border-violet-300 px-2 py-1"
            onClick={onWorkspaceMaximize}
          >
            Maximizar
          </button>
          <button
            type="button"
            data-testid="label-workspace-reset"
            className="text-[11px] font-semibold rounded border border-violet-300 px-2 py-1"
            onClick={onWorkspaceReset}
          >
            Restablecer
          </button>
        </div>
        <span className="text-[10px] font-semibold text-violet-900">Espacio exterior (mm)</span>
        <div className="grid grid-cols-2 gap-2">
          {marginField('Superior', layout.workspacePaddingMm?.topMm ?? 25, (v) =>
            onWorkspacePaddingChange(
              sanitizeWorkspacePadding({ ...layout.workspacePaddingMm, topMm: v })
            ), 'label-workspace-top')}
          {marginField('Inferior', layout.workspacePaddingMm?.bottomMm ?? 25, (v) =>
            onWorkspacePaddingChange(
              sanitizeWorkspacePadding({ ...layout.workspacePaddingMm, bottomMm: v })
            ), 'label-workspace-bottom')}
          {marginField('Izquierdo', layout.workspacePaddingMm?.leftMm ?? 25, (v) =>
            onWorkspacePaddingChange(
              sanitizeWorkspacePadding({ ...layout.workspacePaddingMm, leftMm: v })
            ), 'label-workspace-left')}
          {marginField('Derecho', layout.workspacePaddingMm?.rightMm ?? 25, (v) =>
            onWorkspacePaddingChange(
              sanitizeWorkspacePadding({ ...layout.workspacePaddingMm, rightMm: v })
            ), 'label-workspace-right')}
        </div>
        <button
          type="button"
          data-testid="label-workspace-reset-25"
          className="text-[11px] font-semibold rounded border border-violet-300 px-2 py-1"
          onClick={() => onWorkspacePaddingChange(setWorkspacePaddingUniform(layout, 25).workspacePaddingMm)}
        >
          Restablecer 25 mm por lado
        </button>
      </EditorSection>
      <EditorSection title="1. Papel físico" icon={Sheet}>
        <select
          data-testid="label-paper-preset"
          className="w-full rounded border border-violet-300 px-2 py-1.5 text-xs"
          value={layout.paperPresetId}
          onChange={(e) => setPreset(e.target.value as LabelPaperPresetId)}
        >
          {LABEL_PAPER_PRESETS.filter(
            (p) => p.id === 'custom' || presetAllowedForPrinter(printerId, p.id)
          ).map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs">
            Ancho
            <input
              type="number"
              min={5}
              step={0.1}
              data-testid="label-paper-width"
              value={customW}
              onChange={(e) => setCustomW(e.target.value)}
              onBlur={() => {
                if (paperDraftPending) applyCustomPaper()
              }}
              className="mt-0.5 w-full rounded border border-violet-300 px-2 py-1.5"
            />
          </label>
          <label className="text-xs">
            Alto
            <input
              type="number"
              min={5}
              step={0.1}
              data-testid="label-paper-height"
              value={customH}
              onChange={(e) => setCustomH(e.target.value)}
              onBlur={() => {
                if (paperDraftPending) applyCustomPaper()
              }}
              className="mt-0.5 w-full rounded border border-violet-300 px-2 py-1.5"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="text-[11px] font-semibold rounded border border-violet-300 px-2 py-1"
            onClick={applyCustomPaper}
          >
            Aplicar tamaño personalizado
          </button>
          <button
            type="button"
            className="text-[11px] font-semibold rounded border border-violet-300 px-2 py-1"
            onClick={() => setPaperOrientation('landscape')}
          >
            Horizontal
          </button>
          <button
            type="button"
            className="text-[11px] font-semibold rounded border border-violet-300 px-2 py-1"
            onClick={() => setPaperOrientation('portrait')}
          >
            Vertical
          </button>
        </div>
        <label className="text-xs block">
          DPI impresora
          <input
            type="number"
            min={96}
            max={600}
            step={1}
            data-testid="label-paper-dpi"
            value={layout.dpi}
            onChange={(e) => setDpi(Number(e.target.value))}
            className="mt-0.5 w-full rounded border border-violet-300 px-2 py-1.5"
          />
        </label>
      </EditorSection>

      <EditorSection title="2. Área imprimible (márgenes mm)" icon={Sheet} defaultOpen>
        <p className="text-[10px] text-violet-800">
          Imprimible: {printable.widthMm}×{printable.heightMm} mm
        </p>
        <div className="grid grid-cols-2 gap-2">
          {marginField('Superior', safeMargins.topMm, (v) => patchMargin('topMm', v), 'label-margin-top')}
          {marginField('Inferior', safeMargins.bottomMm, (v) => patchMargin('bottomMm', v), 'label-margin-bottom')}
          {marginField('Izquierdo', safeMargins.leftMm, (v) => patchMargin('leftMm', v), 'label-margin-left')}
          {marginField('Derecho', safeMargins.rightMm, (v) => patchMargin('rightMm', v), 'label-margin-right')}
        </div>
        {zeroMarginWarning ? (
          <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
            TSC TC200: margen 0 mm no garantiza borde físico; el driver suele reservar ≈1 mm.
          </p>
        ) : null}
        {isTsc ? (
          <button
            type="button"
            data-testid="label-margins-tsc-suggested"
            className="text-[11px] font-semibold text-violet-800 underline hover:text-violet-950"
            onClick={applyTscSuggestedMargins}
          >
            Márgenes TSC sugeridos (1 mm)
          </button>
        ) : null}
        <button
          type="button"
          data-testid="label-margins-full-paper"
          className="text-[11px] font-semibold text-violet-800 underline hover:text-violet-950"
          onClick={useFullSurface}
        >
          Usar toda la superficie (márgenes 0)
        </button>
      </EditorSection>
      </div>

      <EditorSection title={`3. Tamaño del diseño · ${Math.round(contentScale * 100)} %`} icon={Maximize2}>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <label>
            Ancho diseño (mm)
            <input
              type="number"
              step={0.1}
              data-testid="label-content-width"
              value={roundMm(displayContentW)}
              onChange={(e) => {
                const sync = syncScaleFromContentWidth(layout, Number(e.target.value))
                onLayoutChange({ ...layout, ...sync })
              }}
              className="mt-0.5 w-full rounded border border-violet-300 px-2 py-1.5"
            />
          </label>
          <label>
            Alto diseño (mm)
            <input
              type="number"
              step={0.1}
              data-testid="label-content-height"
              value={roundMm(displayContentH)}
              disabled={layout.lockAspectRatio}
              onChange={(e) =>
                onLayoutChange({
                  ...layout,
                  lockAspectRatio: false,
                  contentHeightMm: roundMm(Number(e.target.value)),
                })
              }
              className="mt-0.5 w-full rounded border border-violet-300 px-2 py-1.5 disabled:opacity-60"
            />
          </label>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            data-testid="label-lock-aspect"
            checked={layout.lockAspectRatio}
            onChange={(e) => onLayoutChange({ ...layout, lockAspectRatio: e.target.checked })}
          />
          Bloquear proporciones (recomendado — evita deformar código de barras)
        </label>
        <input
          type="range"
          min={25}
          max={200}
          step={5}
          data-testid="label-content-scale"
          value={Math.round(contentScale * 100)}
          onChange={(e) => onContentScaleChange(Number(e.target.value) / 100)}
          className="w-full"
        />
        <p className="text-[10px] text-violet-800/90">
          Escala proporcional; mantiene rotación y posición del centro. No modifica el zoom visual de
          la vista previa.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {(
            [
              ['fit-printable', 'Ajustar al área'],
              ['fit-width', 'Ajustar ancho'],
              ['fit-height', 'Ajustar alto'],
              ['maximize', 'Maximizar'],
              ['center-printable', 'Centro imprimible'],
              ['center-h', 'Centro H'],
              ['center-v', 'Centro V'],
              ['reset-size', 'Tamaño original'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`label-fit-${id}`}
              className="rounded border border-violet-300 bg-white py-1.5 text-[10px] font-semibold hover:bg-violet-100"
              onClick={() => onFitAction(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[10px] text-violet-800/70">
          Centro del papel: X {paperCenterMm(paper).x} mm · Y {paperCenterMm(paper).y} mm
        </p>
      </EditorSection>

      <EditorSection title="4. Posición, rotación y arrastre" icon={Move} defaultOpen>
      <label className="block text-xs font-medium">
        Precisión de movimiento
        <select
          data-testid="label-step-mm"
          value={step}
          onChange={(e) => setStep(Number(e.target.value) as LabelNudgeStepMm)}
          className="mt-1 w-full rounded-lg border border-violet-300 bg-white px-2 py-1.5 text-xs"
        >
          {NUDGE_STEPS.map((s) => (
            <option key={s} value={s}>
              {s} mm
            </option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-3 grid-rows-3 gap-1.5 w-[11rem] mx-auto text-xs font-semibold">
        <span />
        <button
          type="button"
          data-testid="label-nudge-up"
          className="rounded-lg border border-violet-300 bg-white py-2 hover:bg-violet-100"
          onClick={() => nudge(0, -1)}
        >
          ↑ Arriba
        </button>
        <span />
        <button
          type="button"
          data-testid="label-nudge-left"
          className="rounded-lg border border-violet-300 bg-white py-2 hover:bg-violet-100"
          onClick={() => nudge(-1, 0)}
        >
          ← Izq
        </button>
        <button
          type="button"
          data-testid="label-center"
          className="rounded-lg border border-violet-400 bg-violet-100 py-2 hover:bg-violet-200 inline-flex items-center justify-center gap-0.5"
          onClick={centerAll}
        >
          <AlignCenter className="w-3.5 h-3.5" />
          Centro
        </button>
        <button
          type="button"
          data-testid="label-nudge-right"
          className="rounded-lg border border-violet-300 bg-white py-2 hover:bg-violet-100"
          onClick={() => nudge(1, 0)}
        >
          Der →
        </button>
        <span />
        <button
          type="button"
          data-testid="label-nudge-down"
          className="rounded-lg border border-violet-300 bg-white py-2 hover:bg-violet-100"
          onClick={() => nudge(0, 1)}
        >
          ↓ Abajo
        </button>
        <span />
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <label>
          Posición X (mm)
          <input
            type="number"
            step={0.1}
            data-testid="label-pos-x"
            value={transform.positionXmm}
            onChange={(e) =>
              onTransformChange({ ...transform, positionXmm: roundMm(Number(e.target.value)) })
            }
            className="mt-0.5 w-full rounded border border-violet-300 px-2 py-1.5"
          />
        </label>
        <label>
          Posición Y (mm)
          <input
            type="number"
            step={0.1}
            data-testid="label-pos-y"
            value={transform.positionYmm}
            onChange={(e) =>
              onTransformChange({ ...transform, positionYmm: roundMm(Number(e.target.value)) })
            }
            className="mt-0.5 w-full rounded border border-violet-300 px-2 py-1.5"
          />
        </label>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium">Orientación del contenido</p>
        <div className="flex flex-wrap gap-1.5">
          {([0, 90, 180, 270] as const).map((deg) => (
            <button
              key={deg}
              type="button"
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                transform.baseRotationDeg === deg
                  ? 'border-violet-600 bg-violet-200'
                  : 'border-violet-300 bg-white hover:bg-violet-100'
              }`}
              onClick={() => setOrientation(deg)}
            >
              {deg}°
            </button>
          ))}
        </div>
        <p className="text-xs">
          Giro fino: <strong>{transform.fineRotationDeg}°</strong> · Efectivo:{' '}
          <strong>{effective}°</strong> (base {transform.baseRotationDeg}° + fino)
        </p>
        <input
          type="range"
          min={-45}
          max={45}
          step={1}
          value={transform.fineRotationDeg}
          onChange={(e) =>
            onTransformChange({ ...transform, fineRotationDeg: Number(e.target.value) })
          }
          className="w-full"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-violet-300 bg-white py-2 text-xs font-semibold hover:bg-violet-100"
            onClick={() => rotateFine(-5)}
          >
            <RotateCcw className="w-3.5 h-3.5" /> −5°
          </button>
          <button
            type="button"
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-violet-300 bg-white py-2 text-xs font-semibold hover:bg-violet-100"
            onClick={() => rotateFine(5)}
          >
            <RotateCw className="w-3.5 h-3.5" /> +5°
          </button>
          <button
            type="button"
            data-testid="label-reset"
            className="rounded-lg border border-violet-300 bg-white px-3 py-2 text-xs font-semibold hover:bg-violet-100"
            onClick={onReset}
          >
            Restablecer
          </button>
        </div>
      </div>
      </EditorSection>
    </div>
  )
}

export function applyCustomPaperSize(
  layout: LabelPrintLayout,
  printerId: string,
  widthMm: number,
  heightMm: number
): LabelPrintLayout {
  return applyPaperPreset(layout, printerId, 'custom', { widthMm, heightMm }).layout
}

export function createDefaultEditorTransform(
  paper: LabelPaperSpec,
  baseRotationDeg: number
): LabelContentTransform {
  const c = paperCenterMm(paper)
  return {
    positionXmm: c.x,
    positionYmm: c.y,
    baseRotationDeg,
    fineRotationDeg: 0,
  }
}