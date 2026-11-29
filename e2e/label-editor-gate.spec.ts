import { randomUUID } from 'node:crypto'
import { test, expect } from '@playwright/test'
import { buildLayerStyles } from '../src/lib/inventario/label-engine/transform'
import { buildTscTestPrintDocument } from '../src/lib/inventario/productLabelPrint'
import type { LabelContentTransform } from '../src/lib/inventario/label-engine/types'
import {
  attachEvidence,
  clickCenter,
  clickReset,
  gotoLabelEditor,
  positionCenterPx,
  probeIframeLayers,
  probeLabelDesignSize,
  readReactCoords,
  setStepMm,
  waitApplySucceeded,
} from './helpers/labelEditor'

test.describe('TC-ERP label editor gate G1–G8', () => {
  const jobId = randomUUID()

  test.beforeEach(async ({ page }) => {
    await gotoLabelEditor(page, jobId)
  })

  test('G1 — cross-realm: capas iframe y regresión instanceof', async ({ page }) => {
    const probe = await probeIframeLayers(page)
    expect(probe.paperFound).toBe(true)
    expect(probe.positionFound).toBe(true)
    expect(probe.rotationFound).toBe(true)
    expect(probe.labelFound).toBe(true)
    expect(probe.parentInstanceofPaper).toBe(false)
    expect(probe.iframeInstanceofPaper).toBe(true)
    expect(probe.asStyledPaper).toBe(true)
    expect(probe.positionConnected).toBe(true)
    expect(probe.paperRectW).toBeGreaterThan(8)
    expect(probe.paperRectH).toBeGreaterThan(8)
    expect(probe.positionRectW).toBeGreaterThan(8)
    expect(probe.positionRectH).toBeGreaterThan(8)
    expect(probe.applyInlineLeft).toMatch(/mm$/)
    expect(probe.applyInlineTop).toMatch(/mm$/)
    await expect(page.locator('[data-testid="label-geo-debug"]')).toContainText('applySucceeded: true')
    await attachEvidence(page, 'G1-cross-realm')
  })

  test('G2 — centrado real', async ({ page }) => {
    await clickReset(page)
    await clickCenter(page)
    const { x, y } = await readReactCoords(page)
    expect(x).toBe(25)
    expect(y).toBe(12.5)
    const centers = await positionCenterPx(page)
    expect(centers).not.toBeNull()
    expect(Math.abs(centers!.posCx - centers!.paperCx)).toBeLessThan(4)
    expect(Math.abs(centers!.posCy - centers!.paperCy)).toBeLessThan(4)
    await attachEvidence(page, 'G2-center')
  })

  test('G3 — desplazamiento físico ±5 mm desde centro', async ({ page }) => {
    await clickReset(page)
    await clickCenter(page)
    await setStepMm(page, 5)

    const frame = page.frameLocator('[data-testid="label-preview-iframe"]')
    const pos = frame.locator('[data-testid="label-position"]')
    const paper = frame.locator('.label-paper')

    const assertNudge = async (
      testId: string,
      expectedX: number,
      expectedY: number,
      axis: 'x' | 'y',
      sign: number
    ) => {
      const before = await pos.boundingBox()
      const paperBox = await paper.boundingBox()
      expect(before).not.toBeNull()
      expect(paperBox).not.toBeNull()
      await page.locator(`[data-testid="${testId}"]`).click()
      await waitApplySucceeded(page)
      const coords = await readReactCoords(page)
      expect(coords.x).toBe(expectedX)
      expect(coords.y).toBe(expectedY)
      const after = await pos.boundingBox()
      expect(after).not.toBeNull()
      if (axis === 'x') {
        const expectedShift = (5 / 50) * paperBox!.width * sign
        expect(Math.abs(after!.x - before!.x - expectedShift)).toBeLessThan(6)
      } else {
        const expectedShift = (5 / 25) * paperBox!.height * sign
        expect(Math.abs(after!.y - before!.y - expectedShift)).toBeLessThan(6)
      }
      await attachEvidence(page, `G3-${testId}`)
    }

    await assertNudge('label-nudge-right', 30, 12.5, 'x', 1)
    await clickCenter(page)
    await assertNudge('label-nudge-left', 20, 12.5, 'x', -1)
    await clickCenter(page)
    await assertNudge('label-nudge-down', 25, 17.5, 'y', 1)
    await clickCenter(page)
    await assertNudge('label-nudge-up', 25, 7.5, 'y', -1)
  })

  test('G4 — rotaciones y desplazamiento en cada orientación', async ({ page }) => {
    await clickCenter(page)
    const orientations: Array<{ base: 0 | 90 | 180 | 270; fine: number; label: string }> = [
      { base: 0, fine: 0, label: '0' },
      { base: 90, fine: -39, label: '51' },
      { base: 90, fine: 0, label: '90' },
      { base: 90, fine: 20, label: '110' },
      { base: 180, fine: 0, label: '180' },
      { base: 270, fine: 0, label: '270' },
    ]

    for (const o of orientations) {
      await page.getByRole('button', { name: `${o.base}°`, exact: true }).click()
      await page.locator('input[type="range"]').evaluate((el, fine) => {
        const input = el as HTMLInputElement
        input.value = String(fine)
        input.dispatchEvent(new Event('input', { bubbles: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
      }, o.fine)
      await waitApplySucceeded(page)
      const probe = await probeIframeLayers(page)
      expect(probe.computedRotTransform).not.toBe('none')
      expect(probe.computedRotTransform).not.toBe('')
      const centersBefore = await positionCenterPx(page)
      await setStepMm(page, 5)
      await page.locator('[data-testid="label-nudge-right"]').click()
      await waitApplySucceeded(page)
      const centersAfter = await positionCenterPx(page)
      expect(centersBefore).not.toBeNull()
      expect(centersAfter).not.toBeNull()
      expect(Math.abs(centersAfter!.posCx - centersBefore!.posCx)).toBeGreaterThan(2)
      await attachEvidence(page, `G4-rot-${o.label}`)
    }
  })

  test('G5 — ciclo de vida iframe', async ({ page }) => {
    await clickCenter(page)
    for (let i = 0; i < 4; i++) {
      await page.locator('[data-testid="label-nudge-right"]').click()
    }
    await waitApplySucceeded(page)
    const mid = await readReactCoords(page)
    await page.reload()
    await waitApplySucceeded(page)
    const afterReload = await readReactCoords(page)
    expect(afterReload.x).toBeCloseTo(mid.x, 1)
    expect(afterReload.y).toBeCloseTo(mid.y, 1)
    await attachEvidence(page, 'G5-reload')
  })

  test('G6 — persistencia y sanitización de perfil corrupto', async ({ page }) => {
    const corrupt = {
      schemaVersion: 3,
      printerId: 'tsc-50x25',
      paperWidthMm: 50,
      paperHeightMm: 25,
      dpi: 203,
      coordinateSystem: 'absolute-center',
      transform: {
        positionXmm: 56.5,
        positionYmm: 102.5,
        baseRotationDeg: 90,
        fineRotationDeg: 0,
      },
      updatedAt: new Date().toISOString(),
    }
    await page.evaluate((profile) => {
      localStorage.setItem('itad-label-print-calibration-v2:tsc-50x25', JSON.stringify(profile))
    }, corrupt)

    await page.reload()
    await waitApplySucceeded(page)
    const coords = await readReactCoords(page)
    expect(coords.x).toBeLessThanOrEqual(50)
    expect(coords.y).toBeLessThanOrEqual(25)

    let last = coords
    for (let i = 0; i < 5; i++) {
      await page.reload()
      await waitApplySucceeded(page)
      const next = await readReactCoords(page)
      expect(next.x).toBeCloseTo(last.x, 1)
      expect(next.y).toBeCloseTo(last.y, 1)
      last = next
    }
    await attachEvidence(page, 'G6-persist')
  })

  test('G10 — lienzo gris redimensionable por UI', async ({ page }) => {
    await expect(page.locator('[data-testid="label-workspace"]')).toBeVisible()
  await expect(page.locator('[data-testid="label-workspace-resize-se"]')).toBeVisible()
    const width = page.locator('[data-testid="label-workspace-width"]')
    await width.fill('80')
    await width.blur()
    await waitApplySucceeded(page)
    const height = page.locator('[data-testid="label-workspace-height"]')
    await height.fill('90')
    await height.blur()
    await waitApplySucceeded(page)
    await expect(page.getByText(/Lienzo 80×90 mm/)).toBeVisible()
    await attachEvidence(page, 'G10-workspace-80x90')
  })

  test('G12 — papel más grande no escala el diseño', async ({ page }) => {
    const before = await probeLabelDesignSize(page)
    expect(before).not.toBeNull()
    const handle = page.locator('[data-testid="label-paper-resize-e"]')
    const box = await handle.boundingBox()
    if (!box) throw new Error('sin asa este del papel')
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx + 120, cy, { steps: 18 })
    await page.mouse.up()
    await waitApplySucceeded(page)
    const after = await probeLabelDesignSize(page)
    expect(after).not.toBeNull()
    if (before && after) {
      expect(Math.abs(after.labelWidthPx - before.labelWidthPx)).toBeLessThan(3)
      expect(Math.abs(after.labelHeightPx - before.labelHeightPx)).toBeLessThan(4)
      expect(after.paperWidthMm).toBeGreaterThan(50)
    }
    await attachEvidence(page, 'G12-paper-not-scaling-design')
  })

  test('G11 — borrador papel TSC: arrastre sur sin revertir a 25 mm', async ({ page }) => {
    const handle = page.locator('[data-testid="label-paper-resize-s"]')
    await expect(handle).toBeVisible()
    const box = await handle.boundingBox()
    if (!box) throw new Error('sin bounding box del asa de papel')
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx, cy + 90, { steps: 16 })
    await page.mouse.up()
    await waitApplySucceeded(page)
    const paperH = Number(await page.locator('[data-testid="label-paper-height"]').inputValue())
    expect(paperH).toBeGreaterThan(30)
    expect(paperH).not.toBeCloseTo(25, 0)
    await expect(page.getByText(/Formato personalizado en edición/)).toBeVisible()
    await attachEvidence(page, 'G11-paper-draft-resize')
  })

  test('G9 — lienzo exterior: diseño fuera del papel y reposición', async ({ page }) => {
    await expect(page.locator('[data-testid="label-workspace"]')).toBeVisible()
    await clickCenter(page)
    await setStepMm(page, 5)
    for (let i = 0; i < 7; i++) {
      await page.locator('[data-testid="label-nudge-left"]').click()
    }
    await waitApplySucceeded(page)
    const outside = await readReactCoords(page)
    expect(outside.x).toBeLessThan(12)
    await attachEvidence(page, 'G9-outside-paper')
    await clickCenter(page)
    const inside = await readReactCoords(page)
    expect(inside.x).toBe(25)
    await attachEvidence(page, 'G9-back-inside')
  })

  test('G7 — paridad motor impresión vs preview', async ({ page }) => {
    await clickCenter(page)
    await page.locator('[data-testid="label-nudge-right"]').click()
    await waitApplySucceeded(page)
    const { x, y } = await readReactCoords(page)
    const probe = await probeIframeLayers(page)
    const transform: LabelContentTransform = {
      positionXmm: x,
      positionYmm: y,
      baseRotationDeg: 90,
      fineRotationDeg: 0,
    }
    const layers = buildLayerStyles(transform)
    expect(probe.applyInlineLeft).toBe(layers.positionLeft)
    expect(probe.applyInlineTop).toBe(layers.positionTop)

    const html = buildTscTestPrintDocument({
      barcodeAbsoluteUrl: 'http://127.0.0.1:3300/api/utils/generate-barcode?value=TEST&text=0',
    })
    expect(html).toContain(layers.positionLeft)
    expect(html).toContain(`transform:${layers.rotateTransform}`)
    expect(html).not.toMatch(/scale\s*\(/i)
    await attachEvidence(page, 'G7-print-parity')
  })
})