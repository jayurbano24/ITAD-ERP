import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  alignTransform,
  effectiveRotationDeg,
  nudgePaperSpace,
  resetTransform,
  designCompletelyOutsidePaper,
  sanitizeTransform,
  rotatedContentBounds,
  roundMm,
  screenDeltaToPaperMm,
} from '../src/lib/inventario/label-engine/geometry'
import { buildLayerStyles } from '../src/lib/inventario/label-engine/transform'
import { printableRect, sanitizeMargins } from '../src/lib/inventario/label-engine/layout'
import { validatePaperForPrinter } from '../src/lib/inventario/label-engine/printerPaperPolicy'
import {
  buildDefaultLabelPrintLayout,
  labelIntrinsicColumnWidthMm,
  sanitizeLabelPrintLayout,
} from '../src/lib/inventario/label-engine/session'
import { resizePaperFromHandle } from '../src/lib/inventario/label-engine/paperResize'
import { workspaceSizeMm, withWorkspaceSize } from '../src/lib/inventario/label-engine/workspace'
import type { LabelContentTransform, LabelPaperSpec } from '../src/lib/inventario/label-engine/types'

const paper: LabelPaperSpec = { widthMm: 50, heightMm: 25, dpi: 203 }
const content = { widthMm: 25, heightMm: 48 }

function t(base: number, fine = 0, x = 25, y = 12.5): LabelContentTransform {
  return { positionXmm: x, positionYmm: y, baseRotationDeg: base, fineRotationDeg: fine }
}

const orientations = [0, 90, 180, 270, 45, 135] as const

describe('label geometry — nudge en espacio papel', () => {
  for (const deg of orientations) {
    it(`orientación ${deg}° — izquierda reduce X`, () => {
      const start = t(deg, 0, 30, 12.5)
      const left = nudgePaperSpace(start, -1, 0)
      assert.equal(left.positionXmm, 29)
    })
    it(`orientación ${deg}° — derecha aumenta X`, () => {
      const start = t(deg, 0, 25, 12.5)
      const right = nudgePaperSpace(start, 1, 0)
      assert.equal(right.positionXmm, 26)
    })
    it(`orientación ${deg}° — arriba reduce Y`, () => {
      const start = t(deg, 0, 25, 14)
      const up = nudgePaperSpace(start, 0, -1)
      assert.equal(up.positionYmm, 13)
    })
    it(`orientación ${deg}° — abajo aumenta Y`, () => {
      const start = t(deg, 0, 25, 12.5)
      const down = nudgePaperSpace(start, 0, 1)
      assert.equal(down.positionYmm, 13.5)
    })
  }
})

describe('label geometry — rotación efectiva', () => {
  it('base + fine = 110', () => {
    assert.equal(effectiveRotationDeg(t(90, 20)), 110)
  })
  it('capa rotación usa 110°', () => {
    const style = buildLayerStyles(t(90, 20))
    assert.equal(style.rotateTransform, 'rotate(110deg)')
    assert.equal(style.effectiveRotationDeg, 110)
  })
})

describe('label geometry — px a mm en contenedor', () => {
  it('mapea ancho del preview al ancho del papel', () => {
    const mm = screenDeltaToPaperMm(137.5 / 2, 137.5, 50)
    assert.ok(Math.abs(mm - 25) < 0.01)
  })
})

describe('label geometry — centrado', () => {
  it('reset coloca centro del papel', () => {
    const r = resetTransform(paper, 90)
    assert.equal(r.positionXmm, 25)
    assert.equal(r.positionYmm, 12.5)
  })
  it('align center', () => {
    const c = alignTransform(paper, content, t(90, 0, 33, 8), 'center')
    assert.equal(c.positionXmm, 25)
    assert.equal(c.positionYmm, 12.5)
  })
})

describe('label geometry — capas CSS', () => {
  it('posición en centro del papel', () => {
    const style = buildLayerStyles(t(90))
    assert.equal(style.positionLeft, '25mm')
    assert.equal(style.positionTop, '12.5mm')
    assert.equal(style.positionTransform, 'translate(-50%, -50%)')
    assert.equal(style.rotateTransform, 'rotate(90deg)')
  })
  it('nudge X en capa posición', () => {
    const style = buildLayerStyles(t(90, 0, 30, 12.5))
    assert.equal(style.positionLeft, '30mm')
  })
})

describe('label geometry — área imprimible', () => {
  it('márgenes 1 mm en 50x25 → 48x23', () => {
    const m = sanitizeMargins(paper, { topMm: 1, rightMm: 1, bottomMm: 1, leftMm: 1 })
    const area = printableRect(paper, m)
    assert.equal(area.widthMm, 48)
    assert.equal(area.heightMm, 23)
    assert.equal(area.centerXmm, 25)
    assert.equal(area.centerYmm, 12.5)
  })
})

describe('label geometry — sanitize', () => {
  it('rechaza Y=102.5 corrupto', () => {
    const bad = sanitizeTransform(paper, t(90, 0, 50, 102.5))
    assert.equal(bad.positionXmm, 25)
    assert.equal(bad.positionYmm, 12.5)
  })
  it('permite X negativo en lienzo ampliado', () => {
    const ok = sanitizeTransform(paper, t(90, 0, -8, 12.5))
    assert.equal(ok.positionXmm, -8)
    assert.equal(ok.positionYmm, 12.5)
  })
})

describe('label geometry — bounds rotados', () => {
  it('90° intercambia dimensiones efectivas', () => {
    const b = rotatedContentBounds(content, 90, 25, 12.5)
    assert.ok(Math.abs(b.widthMm - 48) < 0.01)
    assert.ok(Math.abs(b.heightMm - 25) < 0.01)
  })
})

describe('label geometry — round', () => {
  it('redondeo 1 decimal', () => {
    assert.equal(roundMm(1.234), 1.2)
  })
})

describe('label geometry — política papel TSC', () => {
  it('rechaza 60×40 en perfil tsc-50x25', () => {
    const v = validatePaperForPrinter('tsc-50x25', 60, 40)
    assert.equal(v.ok, false)
    assert.equal(v.widthMm, 50)
    assert.equal(v.heightMm, 25)
  })
  it('márgenes 0 → imprimible 50×25', () => {
    const m = sanitizeMargins(paper, { topMm: 0, rightMm: 0, bottomMm: 0, leftMm: 0 })
    const area = printableRect(paper, m)
    assert.equal(area.widthMm, 50)
    assert.equal(area.heightMm, 25)
  })
})

describe('label geometry — layout sesión', () => {
  it('sanitiza layout v4 mínimo', () => {
    const { layout } = sanitizeLabelPrintLayout('tsc-50x25', {
      paperWidthMm: 50,
      paperHeightMm: 25,
      dpi: 203,
      transform: t(90),
    })
    assert.equal(layout.paperWidthMm, 50)
    assert.equal(layout.lockAspectRatio, true)
  })
  it('edición: no acopla 50×53 a rollo TSC en borrador', () => {
    const { layout, paperWarning } = sanitizeLabelPrintLayout(
      'tsc-50x25',
      {
        paperWidthMm: 50,
        paperHeightMm: 53,
        dpi: 203,
        paperFormatConfirmed: false,
        transform: t(90),
      },
      { enforcePrinterPaper: false }
    )
    assert.equal(layout.paperHeightMm, 53)
    assert.equal(layout.paperFormatConfirmed, false)
    assert.ok(paperWarning)
  })
  it('impresión: enforcePrinterPaper restaura 50×25', () => {
    const { layout } = sanitizeLabelPrintLayout(
      'tsc-50x25',
      {
        paperWidthMm: 50,
        paperHeightMm: 53,
        dpi: 203,
        transform: t(90),
      },
      { enforcePrinterPaper: true }
    )
    assert.equal(layout.paperHeightMm, 25)
  })
})

describe('label geometry — lienzo exterior', () => {
  it('50×25 papel + 25 mm/side → 100×75 mm', () => {
    const layout = buildDefaultLabelPrintLayout({
      printerId: 'tsc-50x25',
      paperWidthMm: 50,
      paperHeightMm: 25,
      dpi: 203,
      baseRotationDeg: 90,
    })
    const ws = workspaceSizeMm(layout)
    assert.equal(ws.widthMm, 100)
    assert.equal(ws.heightMm, 75)
  })
  it('detecta diseño totalmente fuera del papel', () => {
    const b = rotatedContentBounds(content, 0, -30, 12.5)
    assert.equal(designCompletelyOutsidePaper(b, paper), true)
  })
  it('intrinsic column: natural 25 mm aunque papel 80×50', () => {
    const col = labelIntrinsicColumnWidthMm(
      { naturalContentWidthMm: 25 },
      { printRotate90: true, widthMm: 50, heightMm: 25 }
    )
    assert.equal(col, 25)
  })
  it('resizePaper s en TSC: alto 53 mm sin revertir', () => {
    const layout = buildDefaultLabelPrintLayout({
      printerId: 'tsc-50x25',
      paperWidthMm: 50,
      paperHeightMm: 25,
      dpi: 203,
      baseRotationDeg: 90,
    })
    const ws = workspaceSizeMm(layout)
    const { layout: next } = resizePaperFromHandle(
      layout,
      'tsc-50x25',
      's',
      {
        paperWidthMm: 50,
        paperHeightMm: 25,
        padding: ws.padding,
      },
      0,
      28
    )
    assert.equal(next.paperHeightMm, 53)
    assert.equal(next.paperFormatConfirmed, false)
    assert.equal(next.contentScale, layout.contentScale)
    assert.equal(next.contentWidthMm, layout.contentWidthMm)
    assert.equal(next.contentHeightMm, layout.contentHeightMm)
    assert.equal(next.naturalContentWidthMm, layout.naturalContentWidthMm)
  })
  it('resizePaper e: ancho +5 sin cambiar contentScale', () => {
    const layout = buildDefaultLabelPrintLayout({
      printerId: 'sheet',
      paperWidthMm: 50,
      paperHeightMm: 25,
      dpi: 203,
      baseRotationDeg: 90,
    })
    const ws = workspaceSizeMm(layout)
    const { layout: next } = resizePaperFromHandle(layout, 'sheet', 'e', {
      paperWidthMm: 50,
      paperHeightMm: 25,
      padding: ws.padding,
    }, 5, 0)
    assert.equal(next.paperWidthMm, 55)
    assert.equal(next.contentScale, layout.contentScale)
    assert.equal(next.transform.positionXmm, layout.transform.positionXmm)
  })
  it('withWorkspaceSize 80×90 no altera transform', () => {
    const layout = buildDefaultLabelPrintLayout({
      printerId: 'tsc-50x25',
      paperWidthMm: 50,
      paperHeightMm: 25,
      dpi: 203,
      baseRotationDeg: 90,
    })
    const next = withWorkspaceSize(layout, 80, 90)
    assert.equal(next.workspaceWidthMm, 80)
    assert.equal(next.workspaceHeightMm, 90)
    assert.equal(next.transform.positionXmm, layout.transform.positionXmm)
    assert.equal(next.contentScale, layout.contentScale)
  })
})