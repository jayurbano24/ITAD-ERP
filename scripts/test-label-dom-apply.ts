/**
 * Verifica que applyLabelTransformToDocument modifica left/top en un documento real (linkedom).
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseHTML } from 'linkedom'
import {
  applyLabelTransformToDocument,
  readDomTransformDiagnostics,
} from '../src/lib/inventario/label-engine/transform'
import { buildTscTestPrintDocument } from '../src/lib/inventario/productLabelPrint'

const html = buildTscTestPrintDocument({
  barcodeAbsoluteUrl: 'http://127.0.0.1:3300/api/utils/generate-barcode?value=TEST&text=0',
  brandLogoSrc: '/logo.png',
})

function loadDoc(): Document {
  const { document } = parseHTML(html)
  return document as unknown as Document
}

describe('label DOM apply — capas iframe', () => {
  it('encuentra label-paper y label-position', () => {
    const doc = loadDoc()
    assert.ok(doc.querySelector('.label-paper'))
    assert.ok(doc.querySelector('[data-testid="label-position"]'))
    assert.ok(doc.querySelector('[data-testid="label-printable-area"]'))
    assert.ok(doc.querySelector('[data-testid="label-content-size"]'))
    assert.ok(doc.querySelector('[data-testid="label-rotation"] .label'))
  })

  it('nudge derecha actualiza inline left en mm', () => {
    const doc = loadDoc()
    const t0 = { positionXmm: 25, positionYmm: 12.5, baseRotationDeg: 90, fineRotationDeg: 0 }
    const t1 = { positionXmm: 30, positionYmm: 12.5, baseRotationDeg: 90, fineRotationDeg: 0 }
    applyLabelTransformToDocument(doc, t0)
    const pos = doc.querySelector('[data-testid="label-position"]') as HTMLElement
    assert.equal(pos.style.left, '25mm')
    applyLabelTransformToDocument(doc, t1)
    assert.equal(pos.style.left, '30mm')
    assert.equal(pos.style.top, '12.5mm')
    const canCompute = typeof doc.defaultView?.getComputedStyle === 'function'
    if (canCompute) {
      const diag = readDomTransformDiagnostics(doc, t1)
      assert.ok(diag)
      assert.equal(diag?.layerStatus, 'ok')
      assert.equal(diag?.applySucceeded, true)
    }
  })
})