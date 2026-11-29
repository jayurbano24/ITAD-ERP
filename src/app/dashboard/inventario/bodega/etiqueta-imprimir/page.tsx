'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Printer } from 'lucide-react'
import { TECHCORPS_LETTERHEAD } from '@/lib/ventas/techcorpsLetterhead'
import {
  TSC_TE200_DPI,
  buildDefaultLabelPrintLayout,
  contentRenderSizeMm,
  alignTransform,
  applyEditorWorkspacePreviewCss,
  applyEditorContentIntrinsicCss,
  effectiveContentScaleFromLayout,
  layoutToPaperSpec,
  runLabelFitAction,
  sanitizeLabelPrintLayout,
  confirmPaperFormatDraft,
  validatePaperForPrinter,
  CSS_PX_PER_MM,
  defaultWorkspacePadding,
  sanitizeWorkspacePadding,
  expandWorkspaceHorizontal,
  expandWorkspaceVertical,
  maximizeWorkspaceSurface,
  resetWorkspaceDimensions,
  syncWorkspaceDimensions,
  withWorkspaceSize,
  syncContentDimensionsFromScale,
  workspaceSizeMm,
  type LabelFitAction,
  type LabelContentSizeMm,
  type LabelPaperSpec,
  type LabelPrintLayout,
} from '@/lib/inventario/label-engine'
import {
  measureLabelContentSizeMm,
  readDomTransformDiagnostics,
  type DomTransformDiagnostics,
} from '@/lib/inventario/label-engine/transform'
import {
  designCompletelyOutsidePaper,
  effectiveRotationDeg,
  resetTransform,
  rotatedContentBounds,
} from '@/lib/inventario/label-engine/geometry'
import {
  applyLabelLayoutInStage,
  buildProductLabelPrintDocument,
  buildTscTestPrintDocument,
  getProductLabelPrinterProfile,
  labelPrintChromeSummary,
  loadLabelPrintLayout,
  profileBaseRotationDeg,
  profileUsesLabelPositionEditor,
  readLabelPrintPayload,
  saveLabelPrintLayout,
  type LabelPrintSessionPayload,
  type ProductLabelPrinterId,
} from '@/lib/inventario/productLabelPrint'
import LabelEditor, { applyCustomPaperSize } from './LabelEditor'
import LabelPhysicalPreview from './LabelPhysicalPreview'
import LabelGeometryDebug from './LabelGeometryDebug'
import { useLabelDrag } from './hooks/useLabelDrag'
import { useLabelResize } from './hooks/useLabelResize'
import { useWorkspacePan } from './hooks/useWorkspacePan'
import { useWorkspaceResize } from './hooks/useWorkspaceResize'
import { usePaperResize } from './hooks/usePaperResize'

export default function EtiquetaImprimirPage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-gray-100 p-6 font-sans text-sm">Preparando etiqueta…</div>}
    >
      <EtiquetaImprimirContent />
    </Suspense>
  )
}

function EtiquetaImprimirContent() {
  const searchParams = useSearchParams()
  const jobId = searchParams.get('id')
  const frameRef = useRef<HTMLIFrameElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const paperRef = useRef<HTMLDivElement>(null)
  const printInFlightRef = useRef(false)
  const [visualZoom, setVisualZoom] = useState(1.25)
  const [showGrid, setShowGrid] = useState(true)
  const pendingPrintAfterReloadRef = useRef<LabelPrintLayout | null>(null)

  const [payload, setPayload] = useState<LabelPrintSessionPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [layout, setLayout] = useState<LabelPrintLayout>(() =>
    buildDefaultLabelPrintLayout({
      printerId: 'tsc-50x25',
      paperWidthMm: 50,
      paperHeightMm: 25,
      dpi: TSC_TE200_DPI,
      baseRotationDeg: 90,
    })
  )
  const [contentSize, setContentSize] = useState<LabelContentSizeMm>({ widthMm: 25, heightMm: 40 })
  const [paperWarning, setPaperWarning] = useState<string | undefined>()
  const [fitWarning, setFitWarning] = useState<string | undefined>()
  const [overflowWarning, setOverflowWarning] = useState(false)
  const [designOutsidePaper, setDesignOutsidePaper] = useState(false)
  const [domDiagnostics, setDomDiagnostics] = useState<DomTransformDiagnostics | null>(null)
  const showDebug = searchParams.get('debug') === '1' || process.env.NODE_ENV !== 'production'
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const transform = layout.transform
  const transformRef = useRef(transform)
  transformRef.current = transform

  const activePrinterId: ProductLabelPrinterId =
    payload?.mode === 'test' ? 'tsc-50x25' : payload?.mode === 'asset' ? payload.printerId : 'tsc-50x25'

  const profile = getProductLabelPrinterProfile(activePrinterId)
  const showEditor = profileUsesLabelPositionEditor(profile)

  const paper: LabelPaperSpec = useMemo(() => layoutToPaperSpec(layout), [layout])

  useEffect(() => {
    const parsed = readLabelPrintPayload(jobId)
    if (!parsed) {
      setError(
        jobId
          ? 'No se encontró esta etiqueta (expiró o la ventana es antigua). Vuelva a bodega y pulse Imprimir de nuevo.'
          : 'Abra la etiqueta desde bodega (Imprimir) o use Imprimir prueba — no abra esta página directamente.'
      )
      return
    }
    setPayload(parsed)
    const pid = parsed.mode === 'test' ? 'tsc-50x25' : parsed.printerId
    setLayout(loadLabelPrintLayout(pid))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cargar sesión, no al recalcular paper
  }, [jobId])

  const syncLayoutToFrame = useCallback(
    (next: LabelPrintLayout) => {
      const doc = frameRef.current?.contentDocument ?? undefined
      const { layout: safe, paperWarning: pw } = sanitizeLabelPrintLayout(activePrinterId, next)
      if (pw) setPaperWarning(pw)
      if (!doc || !showEditor) {
        setDomDiagnostics(readDomTransformDiagnostics(doc, safe.transform))
        return
      }
      applyEditorWorkspacePreviewCss(doc, safe)
      applyEditorContentIntrinsicCss(doc, safe)
      const overflow = applyLabelLayoutInStage(doc, safe, activePrinterId)
      setOverflowWarning(overflow?.exceedsPrintableArea ?? false)
      const paperSpec = layoutToPaperSpec(safe)
      if (overflow) {
        setDesignOutsidePaper(designCompletelyOutsidePaper(overflow.bounds, paperSpec))
      } else {
        const rendered = contentRenderSizeMm(safe, contentSize)
        const bounds = rotatedContentBounds(
          rendered,
          effectiveRotationDeg(safe.transform),
          safe.transform.positionXmm,
          safe.transform.positionYmm
        )
        setDesignOutsidePaper(designCompletelyOutsidePaper(bounds, paperSpec))
      }
      setDomDiagnostics(readDomTransformDiagnostics(doc, safe.transform))
      const paperEl = doc.querySelector('.label-paper')
      const label =
        doc.querySelector('.label-rotation .label') ??
        doc.querySelector('.label-content-rotate .label') ??
        doc.querySelector('.label-position .label')
      if (label && label.nodeType === 1 && 'offsetWidth' in label) {
        const paperDataset = paperEl as HTMLElement | null
        const spec =
          paperDataset && paperDataset.dataset
            ? {
                widthMm: Number(paperDataset.dataset.paperWidthMm) || safe.paperWidthMm,
                heightMm: Number(paperDataset.dataset.paperHeightMm) || safe.paperHeightMm,
                dpi: Number(paperDataset.dataset.paperDpi) || safe.dpi,
              }
            : layoutToPaperSpec(safe)
        const measured = measureLabelContentSizeMm(label as HTMLElement, spec)
        const scale = effectiveContentScaleFromLayout(safe)
        const natural = {
          widthMm: scale > 0.01 ? measured.widthMm / scale : measured.widthMm,
          heightMm: scale > 0.01 ? measured.heightMm / scale : measured.heightMm,
        }
        if (safe.naturalContentWidthMm > 0.5) {
          setContentSize({
            widthMm: safe.naturalContentWidthMm,
            heightMm: safe.naturalContentHeightMm,
          })
        } else {
          setContentSize(natural)
        }
        if (natural.widthMm > 0.5 && layoutRef.current.naturalContentWidthMm < 0.5) {
          const withNatural: LabelPrintLayout = {
            ...safe,
            naturalContentWidthMm: natural.widthMm,
            naturalContentHeightMm: natural.heightMm,
            contentWidthMm: safe.contentWidthMm > 0.5 ? safe.contentWidthMm : natural.widthMm,
            contentHeightMm: safe.contentHeightMm > 0.5 ? safe.contentHeightMm : natural.heightMm,
          }
          layoutRef.current = withNatural
          setLayout(withNatural)
        }
      }
    },
    [activePrinterId, contentSize, showEditor]
  )

  const applyLayout = useCallback(() => {
    syncLayoutToFrame(layout)
  }, [syncLayoutToFrame, layout])

  const html = useMemo(() => {
    if (!payload || error) return ''
    const origin = window.location.origin
    const brandLogoSrc = `${origin}${TECHCORPS_LETTERHEAD.logoPrintSrc}`

    if (payload.mode === 'test') {
      const barcodeAbsoluteUrl = `${origin}/api/utils/generate-barcode?value=${encodeURIComponent('TEST-TSC-TE200')}&text=0`
      return buildTscTestPrintDocument({ barcodeAbsoluteUrl, brandLogoSrc, layout })
    }

    const serial = payload.asset.serial_number
    const barcodeAbsoluteUrl = serial
      ? `${origin}/api/utils/generate-barcode?value=${encodeURIComponent(serial)}&text=0`
      : `${origin}/api/utils/generate-barcode?value=NOSERIAL&text=0`

    return buildProductLabelPrintDocument({
      asset: payload.asset,
      barcodeAbsoluteUrl,
      brandLogoSrc,
      printerId: payload.printerId,
      layout,
    })
  }, [
    payload,
    error,
    layout.paperWidthMm,
    layout.paperHeightMm,
    layout.dpi,
    layout.workspacePaddingMm?.topMm,
    layout.workspacePaddingMm?.rightMm,
    layout.workspacePaddingMm?.bottomMm,
    layout.workspacePaddingMm?.leftMm,
    layout.transform,
    layout.contentScale,
  ])

  useEffect(() => {
    if (!payload) return
    document.title = payload.mode === 'test' ? 'Prueba TSC' : 'Etiqueta Techcorp'
  }, [payload])

  const executePrintJob = useCallback(
    (layoutForPrint: LabelPrintLayout) => {
      if (printInFlightRef.current) return
      const frame = frameRef.current
      if (!frame?.contentWindow) {
        window.alert('La vista previa de la etiqueta aún no está lista. Espere unos segundos e intente de nuevo.')
        return
      }
      printInFlightRef.current = true

      const doc = frame.contentDocument
      const images = doc ? Array.from(doc.images) : []

      const sendOnePrintJob = () => {
        if (showEditor) applyLabelLayoutInStage(doc ?? undefined, layoutForPrint, activePrinterId)
        window.setTimeout(() => {
          try {
            frame.contentWindow?.focus()
            frame.contentWindow?.print()
          } catch {
            window.alert(
              'No se pudo abrir la impresión. Compruebe que Chrome tenga permiso y que la impresora TSC esté online ' +
                `con papel ${layoutForPrint.paperWidthMm}×${layoutForPrint.paperHeightMm} mm al 100 %.`
            )
          }
          window.setTimeout(() => {
            printInFlightRef.current = false
          }, 2500)
        }, 700)
      }

      if (images.length === 0) {
        sendOnePrintJob()
        return
      }

      let pending = images.length
      let finished = false
      const finishAssets = () => {
        if (finished) return
        finished = true
        sendOnePrintJob()
      }
      const onAssetReady = () => {
        pending -= 1
        if (pending <= 0) finishAssets()
      }

      images.forEach((img) => {
        if (img.complete) onAssetReady()
        else {
          img.addEventListener('load', onAssetReady, { once: true })
          img.addEventListener('error', onAssetReady, { once: true })
        }
      })
      window.setTimeout(finishAssets, 4000)
    },
    [activePrinterId, showEditor]
  )

  const handleIframeLoad = useCallback(() => {
    const doc = frameRef.current?.contentDocument
    if (!doc) return
    const finish = () => {
      syncLayoutToFrame(layoutRef.current)
      const pendingPrint = pendingPrintAfterReloadRef.current
      if (pendingPrint) {
        pendingPrintAfterReloadRef.current = null
        window.setTimeout(() => executePrintJob(pendingPrint), 150)
      }
    }
    const images = Array.from(doc.images)
    if (images.length === 0) {
      finish()
      return
    }
    let pending = images.length
    let done = false
    const wrapFinish = () => {
      if (done) return
      done = true
      finish()
    }
    const onReady = () => {
      pending -= 1
      if (pending <= 0) wrapFinish()
    }
    images.forEach((img) => {
      if (img.complete) onReady()
      else {
        img.addEventListener('load', onReady, { once: true })
        img.addEventListener('error', onReady, { once: true })
      }
    })
    window.setTimeout(wrapFinish, 4000)
  }, [executePrintJob, syncLayoutToFrame])

  useEffect(() => {
    applyLayout()
  }, [applyLayout])

  const persistLayout = useCallback(
    (next: LabelPrintLayout) => {
      const { layout: safe, paperWarning: pw } = sanitizeLabelPrintLayout(activePrinterId, next)
      setPaperWarning(pw)
      setLayout(safe)
      layoutRef.current = safe
      saveLabelPrintLayout(activePrinterId, safe)
      syncLayoutToFrame(safe)
    },
    [activePrinterId, syncLayoutToFrame]
  )

  const persistTransform = useCallback(
    (nextTransform: LabelPrintLayout['transform']) => {
      persistLayout({ ...layoutRef.current, transform: nextTransform })
    },
    [persistLayout]
  )

  const persistMargins = useCallback(
    (marginsMm: LabelPrintLayout['marginsMm']) => {
      persistLayout({ ...layoutRef.current, marginsMm })
    },
    [persistLayout]
  )

  const persistContentScale = useCallback(
    (contentScale: number) => {
      persistLayout({ ...layoutRef.current, ...syncContentDimensionsFromScale(layoutRef.current, contentScale) })
    },
    [persistLayout]
  )

  const runFit = useCallback(
    (action: LabelFitAction) => {
      const result = runLabelFitAction(action, layoutRef.current, contentSize)
      setFitWarning(result.warning)
      persistLayout(result.layout)
    },
    [contentSize, persistLayout]
  )

  const resetTransformState = useCallback(() => {
    const base = profileBaseRotationDeg(profile)
    const margins = layoutRef.current.marginsMm
    persistLayout({
      ...layoutRef.current,
      transform: resetTransform(paper, base, margins),
    })
  }, [paper, persistLayout, profile])

  const selectionBounds = useMemo(() => {
    const rendered = contentRenderSizeMm(layout, contentSize)
    const rot = effectiveRotationDeg(layout.transform)
    return rotatedContentBounds(
      rendered,
      rot,
      layout.transform.positionXmm,
      layout.transform.positionYmm
    )
  }, [layout, contentSize])

  const resize = useLabelResize({
    paperWidthMm: paper.widthMm,
    paperHeightMm: paper.heightMm,
    getLayout: () => layoutRef.current,
    onLayout: (next) => {
      layoutRef.current = next
      setLayout(next)
      syncLayoutToFrame(next)
    },
    onCommit: () => saveLabelPrintLayout(activePrinterId, layoutRef.current),
  })

  const workspaceResize = useWorkspaceResize({
    getLayout: () => layoutRef.current,
    onLayout: (next) => {
      layoutRef.current = next
      setLayout(next)
      syncLayoutToFrame(next)
    },
    onCommit: () => saveLabelPrintLayout(activePrinterId, layoutRef.current),
  })

  const paperResize = usePaperResize({
    printerId: activePrinterId,
    getLayout: () => layoutRef.current,
    onLayout: (next, pw) => {
      if (pw) setPaperWarning(pw)
      layoutRef.current = next
      setLayout(next)
      syncLayoutToFrame(next)
    },
    onCommit: (committed) => {
      saveLabelPrintLayout(activePrinterId, committed)
    },
  })

  const drag = useLabelDrag({
    paperWidthMm: paper.widthMm,
    paperHeightMm: paper.heightMm,
    getTransform: () => transformRef.current,
    onTransform: (next) => {
      const nextLayout = { ...layoutRef.current, transform: next }
      setLayout(nextLayout)
      syncLayoutToFrame(nextLayout)
    },
    onCommit: () => saveLabelPrintLayout(activePrinterId, layoutRef.current),
  })

  const workspacePan = useWorkspacePan()

  const fitWorkspaceToScreen = useCallback(() => {
    const vp = viewportRef.current
    if (!vp) return
    const ws = workspaceSizeMm(layoutRef.current)
    const pad = 16
    const zx = (vp.clientWidth - pad) / (ws.widthMm * CSS_PX_PER_MM)
    const zy = (vp.clientHeight - pad) / (ws.heightMm * CSS_PX_PER_MM)
    setVisualZoom(Math.min(3, Math.max(0.35, Math.min(zx, zy))))
  }, [])

  const centerPaperInViewport = useCallback(() => {
    const vp = viewportRef.current
    if (!vp) return
    const ws = workspaceSizeMm(layoutRef.current)
    const paperCx = (ws.padding.leftMm + layoutRef.current.paperWidthMm / 2) * CSS_PX_PER_MM * visualZoom
    const paperCy = (ws.padding.topMm + layoutRef.current.paperHeightMm / 2) * CSS_PX_PER_MM * visualZoom
    vp.scrollLeft = Math.max(0, paperCx - vp.clientWidth / 2)
    vp.scrollTop = Math.max(0, paperCy - vp.clientHeight / 2)
  }, [visualZoom])

  const centerDesignInPaper = useCallback(() => {
    const layout = layoutRef.current
    const rendered = contentRenderSizeMm(layout, contentSize)
    persistTransform(
      alignTransform(paper, rendered, layout.transform, 'center', {
        marginsMm: layout.marginsMm,
        contentScale: effectiveContentScaleFromLayout(layout),
      })
    )
  }, [contentSize, paper, persistTransform])

  const expandWorkspaceArea = useCallback(() => {
    let next = expandWorkspaceHorizontal(layoutRef.current, 10)
    next = expandWorkspaceVertical(next, 10)
    persistLayout(next)
  }, [persistLayout])

  const fullscreenWorkspace = useCallback(() => {
    void viewportRef.current?.requestFullscreen?.()
  }, [])

  const persistWorkspacePadding = useCallback(
    (padding: LabelPrintLayout['workspacePaddingMm']) => {
      persistLayout(
        syncWorkspaceDimensions({
          ...layoutRef.current,
          workspacePaddingMm: sanitizeWorkspacePadding(padding),
          workspaceWidthMm: 0,
          workspaceHeightMm: 0,
        })
      )
    },
    [persistLayout]
  )

  const persistWorkspaceOuterSize = useCallback(
    (widthMm: number, heightMm: number) => {
      persistLayout(withWorkspaceSize(layoutRef.current, widthMm, heightMm))
    },
    [persistLayout]
  )

  const resetWorkspace = useCallback(() => {
    persistLayout(resetWorkspaceDimensions(layoutRef.current))
  }, [persistLayout])

  const maximizeWorkspace = useCallback(() => {
    persistLayout(maximizeWorkspaceSurface(layoutRef.current))
  }, [persistLayout])

  const flushPaperDraftForPrint = useCallback((): { layout: LabelPrintLayout; paperChanged: boolean } => {
    const cur = layoutRef.current
    if (typeof document === 'undefined') return { layout: cur, paperChanged: false }
    const wEl = document.querySelector('[data-testid="label-paper-width"]') as HTMLInputElement | null
    const hEl = document.querySelector('[data-testid="label-paper-height"]') as HTMLInputElement | null
    if (!wEl || !hEl) return { layout: cur, paperChanged: false }
    const w = Number(wEl.value)
    const h = Number(hEl.value)
    if (!Number.isFinite(w) || !Number.isFinite(h)) return { layout: cur, paperChanged: false }
    if (Math.abs(w - cur.paperWidthMm) < 0.05 && Math.abs(h - cur.paperHeightMm) < 0.05) {
      return { layout: cur, paperChanged: false }
    }
    const { layout: safe, paperWarning: pw } = sanitizeLabelPrintLayout(
      activePrinterId,
      applyCustomPaperSize(cur, activePrinterId, w, h)
    )
    if (pw) setPaperWarning(pw)
    layoutRef.current = safe
    setLayout(safe)
    saveLabelPrintLayout(activePrinterId, safe)
    return { layout: safe, paperChanged: true }
  }, [activePrinterId])

  const confirmPaperFormat = useCallback(() => {
    const result = confirmPaperFormatDraft(layoutRef.current, activePrinterId)
    persistLayout(result.layout)
    if (result.paperWarning) setPaperWarning(result.paperWarning)
  }, [activePrinterId, persistLayout])

  const handlePrint = () => {
    if (printInFlightRef.current) {
      window.alert('Ya hay una impresión en curso. Espere a que aparezca el diálogo de Chrome.')
      return
    }
    const frame = frameRef.current
    if (!frame?.contentWindow) {
      window.alert('La vista previa de la etiqueta aún no está lista. Espere a que cargue el iframe e intente de nuevo.')
      return
    }

    const { layout: layoutForPrint, paperChanged } = flushPaperDraftForPrint()

    const physical = validatePaperForPrinter(
      activePrinterId,
      layoutForPrint.paperWidthMm,
      layoutForPrint.paperHeightMm
    )
    if (!physical.ok) {
      const ok = window.confirm(
        `${physical.warning ?? 'El tamaño de papel no coincide con el rollo estándar del perfil.'}\n\n` +
          `¿Imprimir con ${layoutForPrint.paperWidthMm}×${layoutForPrint.paperHeightMm} mm? ` +
          'Solo continúe si el rollo físico y el driver Windows usan exactamente ese tamaño.'
      )
      if (!ok) return
    } else if (layoutForPrint.paperFormatConfirmed === false) {
      const ok = window.confirm(
        `Confirme que el rollo instalado mide ${layoutForPrint.paperWidthMm}×${layoutForPrint.paperHeightMm} mm y que el driver Windows usa el mismo tamaño. ¿Imprimir?`
      )
      if (!ok) return
    }

    const profilePaper = getProductLabelPrinterProfile(activePrinterId)
    if (
      profilePaper.heightMm &&
      (profilePaper.widthMm !== layoutForPrint.paperWidthMm ||
        profilePaper.heightMm !== layoutForPrint.paperHeightMm)
    ) {
      const ok = window.confirm(
        `El papel del editor es ${layoutForPrint.paperWidthMm}×${layoutForPrint.paperHeightMm} mm, ` +
          `pero el perfil del ERP es ${profilePaper.widthMm}×${profilePaper.heightMm} mm. ` +
          `En Windows el driver TSC debe usar el mismo tamaño o Chrome puede fallar. ¿Continuar?`
      )
      if (!ok) return
    }

    if (designOutsidePaper) {
      window.alert('El diseño está completamente fuera del papel físico. Acérquelo antes de imprimir.')
      return
    }

    if (overflowWarning) {
      const ok = window.confirm(
        'El contenido excede el área imprimible. Puede recortarse en la impresora. ¿Imprimir igual?'
      )
      if (!ok) return
    }

    const runPrint = () => {
      syncLayoutToFrame(layoutForPrint)
      executePrintJob(layoutForPrint)
    }

    if (paperChanged) {
      window.setTimeout(() => runPrint(), 450)
      return
    }

    runPrint()
  }

  const printSummary = payload
    ? labelPrintChromeSummary(payload.mode === 'test' ? 'test' : payload.printerId)
  : null

  if (error) {
    return (
      <div className="min-h-screen bg-gray-100 p-6 font-sans text-sm text-gray-800 max-w-md mx-auto space-y-4">
        <p className="font-bold text-red-700">{error}</p>
        <Link
          href="/dashboard/inventario/bodega"
          className="inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-white font-semibold hover:bg-indigo-500"
        >
          Volver a bodega
        </Link>
      </div>
    )
  }

  if (!html) {
    return <div className="min-h-screen bg-gray-100 p-6 font-sans text-sm">Preparando etiqueta…</div>
  }

  const effectiveRot = effectiveRotationDeg(transform)
  const wsPad = layout.workspacePaddingMm ?? defaultWorkspacePadding()
  const iframeDocKey = `${layout.paperWidthMm}x${layout.paperHeightMm}x${layout.dpi}x${layout.workspaceWidthMm ?? 0}x${layout.workspaceHeightMm ?? 0}`

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      <div className="print:hidden w-full max-w-7xl mx-auto p-3 sm:p-4 space-y-3">
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs text-sky-950 space-y-1">
          <p className="font-bold text-sm">
            {printSummary?.profileName ?? 'Impresión'} · {paper.widthMm}×{paper.heightMm} mm ·{' '}
            {layout.dpi} DPI
          </p>
          <p className="text-[10px] text-sky-800/85 leading-snug">
            Chrome 100 % · 1 etiqueta/página · driver Windows sin márgenes extra (el ERP no controla
            la cola de impresión).
          </p>
        </div>

        {paperWarning ? (
          <p className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2">
            {paperWarning}
          </p>
        ) : null}
        {fitWarning ? (
          <p className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2">
            {fitWarning}
          </p>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4 items-start">
          <section className="rounded-xl border border-slate-300 bg-white px-2 py-2 shadow-sm lg:sticky lg:top-3">
            <p className="text-xs font-bold text-slate-800 text-center mb-1">Hoja de trabajo</p>
            <LabelPhysicalPreview
              paper={paper}
              layout={layout}
              selectionBounds={selectionBounds}
              iframeDocKey={iframeDocKey}
              iframeHtml={html}
              onIframeLoad={handleIframeLoad}
              viewportRef={viewportRef}
              workspaceRef={workspaceRef}
              paperRef={paperRef}
              iframeRef={frameRef}
              overflowWarning={overflowWarning}
              designOutsidePaper={designOutsidePaper}
              effectiveRotationDeg={effectiveRot}
              positionXmm={transform.positionXmm}
              positionYmm={transform.positionYmm}
              visualZoom={Number.isFinite(visualZoom) && visualZoom > 0 ? visualZoom : 1.25}
              showGrid={showGrid}
              onVisualZoomChange={setVisualZoom}
              onShowGridChange={setShowGrid}
              onFitScreen={fitWorkspaceToScreen}
              onCenterPaper={centerPaperInViewport}
              onCenterDesign={centerDesignInPaper}
              onExpandWorkspace={expandWorkspaceArea}
              onFullscreen={fullscreenWorkspace}
              onPointerDown={drag.onPointerDown}
              onPointerMove={(e) => {
                if (workspacePan.isPanning()) return
                workspaceResize.onHandlePointerMove(e, workspaceRef.current)
                if (workspaceResize.isResizing()) return
                paperResize.onHandlePointerMove(e, paperRef.current)
                if (paperResize.isResizing()) return
                drag.onPointerMove(e, paperRef.current)
                resize.onHandlePointerMove(e, paperRef.current)
              }}
              onPointerUp={(e) => {
                workspaceResize.onHandlePointerUp(e)
                paperResize.onHandlePointerUp(e)
                drag.onPointerUp(e)
                resize.onHandlePointerUp(e)
              }}
              onWorkspaceResizeHandleDown={workspaceResize.onHandlePointerDown}
              onPaperResizeHandleDown={paperResize.onHandlePointerDown}
              onViewportPointerDown={workspacePan.onViewportPointerDown}
              onViewportPointerMove={workspacePan.onViewportPointerMove}
              onViewportPointerUp={workspacePan.onViewportPointerUp}
              onResizeHandleDown={resize.onHandlePointerDown}
            />
          </section>

          <div className="flex min-w-0 flex-col gap-3">
            {showEditor ? (
              <LabelEditor
                paper={paper}
                printerId={activePrinterId}
                layout={layout}
                measuredContent={contentSize}
                onLayoutChange={persistLayout}
                onTransformChange={persistTransform}
                onMarginsChange={persistMargins}
                onContentScaleChange={persistContentScale}
                onFitAction={runFit}
                onReset={resetTransformState}
                onWorkspacePaddingChange={persistWorkspacePadding}
                onWorkspaceSizeChange={persistWorkspaceOuterSize}
                onWorkspaceExpandH={() =>
                  persistLayout(expandWorkspaceHorizontal(layoutRef.current, 10))
                }
                onWorkspaceExpandV={() =>
                  persistLayout(expandWorkspaceVertical(layoutRef.current, 10))
                }
                onWorkspaceMaximize={maximizeWorkspace}
                onWorkspaceReset={resetWorkspace}
                onConfirmPaperFormat={confirmPaperFormat}
              />
            ) : null}

            <button
              type="button"
              onClick={handlePrint}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold shrink-0"
            >
              <Printer className="w-5 h-5" />
              Imprimir etiqueta
            </button>

            {showDebug ? <LabelGeometryDebug transform={transform} dom={domDiagnostics} /> : null}
          </div>
        </div>
      </div>
    </div>
  )
}