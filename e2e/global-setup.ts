import { chromium, type FullConfig } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'

async function globalSetup(config: FullConfig) {
  dotenv.config({ path: path.join(process.cwd(), '.env.local') })
  dotenv.config({ path: path.join(process.cwd(), '.env') })

  const authDir = path.join(process.cwd(), 'e2e', '.auth')
  const authFile = path.join(authDir, 'user.json')
  if (fs.existsSync(authFile)) {
    return
  }

  const email = process.env.PLAYWRIGHT_TEST_EMAIL ?? process.env.E2E_TEST_EMAIL
  const password = process.env.PLAYWRIGHT_TEST_PASSWORD ?? process.env.E2E_TEST_PASSWORD
  if (!email || !password) {
    console.warn(
      '[e2e] Sin PLAYWRIGHT_TEST_EMAIL/PASSWORD ni e2e/.auth/user.json — las pruebas del dashboard pueden redirigir al login.'
    )
    return
  }

  fs.mkdirSync(authDir, { recursive: true })
  const baseURL = config.projects[0]?.use?.baseURL ?? 'http://127.0.0.1:3300'
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(baseURL)
  await page.locator('input[name="email"]').fill(email)
  await page.locator('input[name="password"]').fill(password)
  await page.locator('button[type="submit"]').click()
  await page.waitForURL(/\/dashboard/, { timeout: 90_000 })
  await page.context().storageState({ path: authFile })
  await browser.close()
  console.log('[e2e] Sesión guardada en e2e/.auth/user.json')
}

export default globalSetup