import type { LabelPaperSpec, LabelPrintLayout } from './types'
import { workspaceSizeMm } from './workspace'

/** Capa 1 papel + capas posición / rotación / contenido. */
export function buildLabelPaperStageCss(
  paper: LabelPaperSpec,
  options?: { leadingGapMm?: number; contentColumnWidthMm?: number }
): string {
  const w = `${paper.widthMm}mm`
  const h = `${paper.heightMm}mm`
  const col = options?.contentColumnWidthMm ?? paper.heightMm
  const leadingPad = options?.leadingGapMm ? `padding-top: ${options.leadingGapMm}mm;` : ''
  return `
    html, body {
      width: ${w};
      height: ${h};
      margin: 0;
      padding: 0;
      overflow: hidden;
    }
    .label-paper {
      width: ${w};
      height: ${h};
      position: relative;
      overflow: hidden;
      margin: 0;
      box-sizing: border-box;
    }
    .label-printable,
    .label-printable-area {
      position: absolute;
      box-sizing: border-box;
      pointer-events: none;
      border: 1px dashed rgba(16, 185, 129, 0.75);
      z-index: 1;
    }
    @media print {
      .label-printable,
      .label-printable-area {
        border: none !important;
      }
    }
    .label-content-scale {
      display: inline-block;
      transform-origin: center center;
    }
    .label-position,
    .label-content-mount {
      position: absolute;
      left: 0;
      top: 0;
      display: inline-block;
      box-sizing: border-box;
      transform-origin: center center;
    }
    .label-content-rotate {
      display: inline-block;
      transform-origin: center center;
    }
    .label-content-rotate > .label,
    .label-position > .label-content-rotate > .label,
    .label-content-mount > .label {
      box-sizing: border-box;
      width: ${col}mm !important;
      max-width: ${col}mm !important;
      height: auto !important;
      min-height: 0 !important;
      overflow: hidden;
      ${leadingPad}
    }
    .brand-row.brand-row--feed-edge {
      margin-top: 0;
    }`
}

const EDITOR_PREVIEW_STYLE_ID = 'label-editor-workspace-preview'
const EDITOR_CONTENT_INTRINSIC_STYLE_ID = 'label-editor-content-intrinsic'

/** Fija el ancho del bloque HTML de la etiqueta en mm naturales (no hereda el papel). */
export function buildEditorContentIntrinsicCss(layout: LabelPrintLayout): string {
  const w = layout.naturalContentWidthMm
  if (!w || w < 0.5) return ''
  return `
    .label-content-rotate > .label,
    .label-position > .label-content-rotate > .label,
    .label-content-mount > .label {
      width: ${w}mm !important;
      max-width: ${w}mm !important;
    }`
}

export function applyEditorContentIntrinsicCss(
  doc: Document | null | undefined,
  layout: LabelPrintLayout
): void {
  if (!doc?.head) return
  const css = buildEditorContentIntrinsicCss(layout)
  let el = doc.getElementById(EDITOR_CONTENT_INTRINSIC_STYLE_ID) as HTMLStyleElement | null
  if (!css) {
    el?.remove()
    return
  }
  if (!el) {
    el = doc.createElement('style')
    el.id = EDITOR_CONTENT_INTRINSIC_STYLE_ID
    doc.head.appendChild(el)
  }
  el.textContent = css
}

/** Solo vista previa del editor: papel dentro de un lienzo mayor, sin recortar el diseño. */
export function buildEditorWorkspacePreviewCss(layout: LabelPrintLayout): string {
  const ws = workspaceSizeMm(layout)
  const w = layout.paperWidthMm
  const h = layout.paperHeightMm
  return `
    html, body {
      width: ${ws.widthMm}mm !important;
      height: ${ws.heightMm}mm !important;
      max-width: none !important;
      max-height: none !important;
      overflow: visible !important;
      background: transparent !important;
    }
    .label-paper {
      position: absolute !important;
      left: ${ws.padding.leftMm}mm !important;
      top: ${ws.padding.topMm}mm !important;
      width: ${w}mm !important;
      height: ${h}mm !important;
      overflow: visible !important;
    }
    .label-printable,
    .label-printable-area {
      display: none !important;
    }
    @media print {
      html, body {
        width: ${w}mm !important;
        height: ${h}mm !important;
        overflow: hidden !important;
      }
      .label-paper {
        position: relative !important;
        left: 0 !important;
        top: 0 !important;
        overflow: hidden !important;
      }
      .label-printable,
      .label-printable-area {
        display: block !important;
      }
    }`
}

export function applyEditorWorkspacePreviewCss(
  doc: Document | null | undefined,
  layout: LabelPrintLayout
): void {
  if (!doc?.head) return
  let el = doc.getElementById(EDITOR_PREVIEW_STYLE_ID) as HTMLStyleElement | null
  if (!el) {
    el = doc.createElement('style')
    el.id = EDITOR_PREVIEW_STYLE_ID
    doc.head.appendChild(el)
  }
  el.textContent = buildEditorWorkspacePreviewCss(layout)
  const paperEl = doc.querySelector('.label-paper') as HTMLElement | null
  if (paperEl) {
    paperEl.dataset.paperWidthMm = String(layout.paperWidthMm)
    paperEl.dataset.paperHeightMm = String(layout.paperHeightMm)
    paperEl.dataset.paperDpi = String(layout.dpi)
  }
}

export function buildLabelPaperPrintCss(
  paper: LabelPaperSpec,
  options?: { leadingGapMm?: number; contentColumnWidthMm?: number }
): string {
  const w = `${paper.widthMm}mm`
  const h = `${paper.heightMm}mm`
  const col = options?.contentColumnWidthMm ?? paper.heightMm
  const leadingPad = options?.leadingGapMm ? `padding-top: ${options.leadingGapMm}mm !important;` : ''
  return `
      .label-paper {
        width: ${w};
        height: ${h};
        overflow: hidden;
        position: relative;
        margin: 0;
      }
      .label-printable {
        border: none !important;
      }
      .label-position,
      .label-content-mount {
        position: absolute;
        display: inline-block;
        transform-origin: center center;
      }
      .label-content-rotate {
        display: inline-block;
        transform-origin: center center;
      }
      .label-content-rotate > .label,
      .label-content-mount > .label {
        width: ${col}mm !important;
        max-width: ${col}mm !important;
        height: auto !important;
        min-height: 0 !important;
        overflow: hidden;
        border-color: transparent !important;
        ${leadingPad}
      }`
}