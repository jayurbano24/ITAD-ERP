/**
 * Regresión: nunca usar instanceof HTMLElement entre el realm del iframe y el padre.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

const FILES = [
  'src/lib/inventario/label-engine/transform.ts',
  'src/app/dashboard/inventario/bodega/etiqueta-imprimir/page.tsx',
]

describe('regresión cross-realm — sin instanceof HTMLElement en pipeline iframe', () => {
  for (const rel of FILES) {
    it(`${rel} no usa instanceof HTMLElement`, () => {
      const abs = path.join(process.cwd(), rel)
      const src = fs.readFileSync(abs, 'utf8')
      assert.ok(!/instanceof\s+HTMLElement/.test(src), `Encontrado instanceof HTMLElement en ${rel}`)
    })
  }
})