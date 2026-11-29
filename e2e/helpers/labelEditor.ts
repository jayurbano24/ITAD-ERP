import { expect, type Page } from '@playwright/test'

const LABEL_PRINT_SESSION_KEY = 'itad-label-print-v1'
const labelCalibrationKeyTsc = 'itad-label-print-calibration-v2:tsc-50x25'

function labelJobStorageKey(jobId: string): string {
  return `${LABEL_PRINT_SESSION_KEY}:${jobId}`
}

export type IframeLayerProbe = {
  paperFound: boolean
  positionFound: boolean
  rotationFound: boolean
  labelFound: boolean
  applyInlineLeft: string
  applyInlineTop: string
  parentInstanceofPaper: boolean
  iframeInstanceofPaper: boolean
  asStyledPaper: boolean
  positionConnected: boolean
  paperRectW: number
  paperRectH: number
  positionRectW: number
  positionRectH: number
  computedPosTransform: string
  computedRotTransform: string
}

export async function seedLabelSession(page: Page, jobId: string, mode: 'test' | 'asset' = 'test') {
  const payload =
    mode === 'test'
      ? { mode: 'test' as const, savedAt: Date.now() }
      : {
          mode: 'asset' as const,
          printerId: 'tsc-50x25' as const,
          savedAt: Date.now(),
          asset: {
            serial_number: 'E2E-SERIAL',
            manufacturer: 'E2E',
            model: 'Test',
            asset_type: 'Laptop',
            ticket_code: 'T-E2E',
          },
        }

  await page.addInitScript(
    ({ jobId, envelope, sessionKey, jobKey, calKey }) => {
      localStorage.setItem(jobKey, envelope)
      localStorage.setItem(sessionKey, envelope)
      localStorage.removeItem(calKey)
    },
    {
      jobId,
      envelope: JSON.stringify(payload),
      sessionKey: LABEL_PRINT_SESSION_KEY,
      jobKey: labelJobStorageKey(jobId),
      calKey: labelCalibrationKeyTsc,
    }
  )
}

export async function gotoLabelEditor(page: Page, jobId: string) {
  await seedLabelSession(page, jobId)
  await page.goto(`/dashboard/inventario/bodega/etiqueta-imprimir?id=${encodeURIComponent(jobId)}&debug=1`)
  if (!page.url().includes('etiqueta-imprimir')) {
    throw new Error(
      `Redirigido fuera del editor (${page.url()}). Configure PLAYWRIGHT_TEST_EMAIL/PASSWORD o e2e/.auth/user.json`
    )
  }
  await page.waitForSelector('[data-testid="label-preview-iframe"]', { timeout: 60_000 })
  await waitApplySucceeded(page)
}

export async function waitApplySucceeded(page: Page) {
  const debug = page.locator('[data-testid="label-geo-debug"]')
  await expect(debug).toContainText('capas: ok', { timeout: 45_000 })
  await expect(debug).toContainText('applySucceeded: true', { timeout: 45_000 })
}

export async function probeIframeLayers(page: Page): Promise<IframeLayerProbe> {
  return page.evaluate(() => {
    const iframe = document.querySelector('[data-testid="label-preview-iframe"]') as HTMLIFrameElement | null
    const doc = iframe?.contentDocument
    const win = doc?.defaultView
    if (!doc || !win || !iframe?.contentWindow) {
      return {
        paperFound: false,
        positionFound: false,
        rotationFound: false,
        labelFound: false,
        applyInlineLeft: '',
        applyInlineTop: '',
        parentInstanceofPaper: false,
        iframeInstanceofPaper: false,
        asStyledPaper: false,
        positionConnected: false,
        paperRectW: 0,
        paperRectH: 0,
        positionRectW: 0,
        positionRectH: 0,
        computedPosTransform: '',
        computedRotTransform: '',
      }
    }
    const paper = doc.querySelector('.label-paper')
    const position = doc.querySelector('[data-testid="label-position"]')
    const rotate = doc.querySelector('[data-testid="label-content-rotate"]')
    const label = doc.querySelector('.label-content-rotate .label')
    const parentHT = window.HTMLElement
    const iframeHT = (iframe.contentWindow as unknown as { HTMLElement: typeof HTMLElement })?.HTMLElement
    const paperEl = paper as HTMLElement | null
    const posEl = position as HTMLElement | null
    const rotEl = rotate as HTMLElement | null
    const posCs = posEl ? win.getComputedStyle(posEl) : null
    const rotCs = rotEl ? win.getComputedStyle(rotEl) : null
    const paperRect = paperEl?.getBoundingClientRect()
    const posRect = posEl?.getBoundingClientRect()
    return {
      paperFound: Boolean(paper),
      positionFound: Boolean(position),
      rotationFound: Boolean(rotate),
      labelFound: Boolean(label),
      applyInlineLeft: posEl?.style.left ?? '',
      applyInlineTop: posEl?.style.top ?? '',
      parentInstanceofPaper: paper instanceof parentHT,
      iframeInstanceofPaper: paper instanceof iframeHT,
      asStyledPaper: Boolean(paperEl && typeof paperEl.style === 'object'),
      positionConnected: Boolean(posEl?.isConnected),
      paperRectW: paperRect?.width ?? 0,
      paperRectH: paperRect?.height ?? 0,
      positionRectW: posRect?.width ?? 0,
      positionRectH: posRect?.height ?? 0,
      computedPosTransform: posCs?.transform ?? '',
      computedRotTransform: rotCs?.transform ?? '',
    }
  })
}

export async function readReactCoords(page: Page) {
  const x = await page.locator('[data-testid="label-pos-x"]').inputValue()
  const y = await page.locator('[data-testid="label-pos-y"]').inputValue()
  return { x: Number(x), y: Number(y) }
}

export async function setStepMm(page: Page, step: number) {
  await page.locator('[data-testid="label-step-mm"]').selectOption(String(step))
}

export async function clickCenter(page: Page) {
  await page.locator('[data-testid="label-center"]').click()
  await waitApplySucceeded(page)
}

export async function clickReset(page: Page) {
  await page.locator('[data-testid="label-reset"]').click()
  await waitApplySucceeded(page)
}

export async function positionCenterPx(page: Page) {
  const frame = page.frameLocator('[data-testid="label-preview-iframe"]')
  const paper = frame.locator('.label-paper')
  const pos = frame.locator('[data-testid="label-position"]')
  const paperBox = await paper.boundingBox()
  const posBox = await pos.boundingBox()
  if (!paperBox || !posBox) return null
  return {
    paperCx: paperBox.x + paperBox.width / 2,
    paperCy: paperBox.y + paperBox.height / 2,
    posCx: posBox.x + posBox.width / 2,
    posCy: posBox.y + posBox.height / 2,
    paperBox,
    posBox,
  }
}

export type LabelDesignProbe = {
  labelWidthPx: number
  labelHeightPx: number
  scaleInline: string
  paperWidthMm: number
}

export async function probeLabelDesignSize(page: Page): Promise<LabelDesignProbe | null> {
  const frame = page.frameLocator('[data-testid="label-preview-iframe"]')
  return frame.locator('body').evaluate(() => {
    const label = document.querySelector('.label') as HTMLElement | null
    const scale = document.querySelector('[data-testid="label-content-size"]') as HTMLElement | null
    const paper = document.querySelector('.label-paper') as HTMLElement | null
    if (!label) return null
    const rect = label.getBoundingClientRect()
    return {
      labelWidthPx: rect.width,
      labelHeightPx: rect.height,
      scaleInline: scale?.style.transform ?? '',
      paperWidthMm: Number(paper?.dataset.paperWidthMm) || 0,
    }
  })
}

export async function attachEvidence(page: Page, name: string) {
  const probe = await probeIframeLayers(page)
  const coords = await readReactCoords(page)
  const centers = await positionCenterPx(page)
  await page.screenshot({ path: `e2e-results/evidence-${name}.png`, fullPage: true })
  return { probe, coords, centers }
}