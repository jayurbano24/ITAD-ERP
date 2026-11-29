'use client'

import Link from 'next/link'
import { ArrowLeft, CheckCircle, Printer } from 'lucide-react'
import { openTscTestPrintWindow, TSC_USB_PRINT_CHECKLIST } from '@/lib/inventario/productLabelPrint'

export default function ImprimirPruebaTscPage() {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 dark:bg-surface-950 p-6">
      <div className="max-w-lg mx-auto space-y-6">
        <Link
          href="/dashboard/inventario/bodega"
          className="inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-brand-600"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a bodega
        </Link>

        <div className="rounded-2xl border border-gray-200 dark:border-surface-800 bg-white dark:bg-surface-900 p-6 shadow-sm space-y-4">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Prueba de impresión TSC TE-200</h1>
          <p className="text-sm text-gray-600 dark:text-surface-400">
            Abre una ventana con la etiqueta <strong>50×25 mm</strong>; pulse{' '}
            <strong>Imprimir etiqueta</strong> en esa ventana y elija la TSC en Chrome. No afecta inventario.
          </p>

          <button
            type="button"
            onClick={() => openTscTestPrintWindow()}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold transition-colors"
          >
            <Printer className="w-5 h-5" />
            Imprimir etiqueta de prueba
          </button>

          <div className="rounded-xl border border-sky-200 dark:border-sky-800/50 bg-sky-50 dark:bg-sky-950/30 p-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-sky-800 dark:text-sky-300 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" />
              En el diálogo de Windows
            </p>
            <ul className="text-xs text-sky-900 dark:text-sky-100/90 list-disc pl-4 space-y-1">
              <li>Impresora: <strong>TSC TE200</strong> (USB) — no «TSC T-200» (archivo .prn)</li>
              <li>Tamaño: <strong>50×25 mm</strong></li>
              <li>Escala <strong>100 %</strong>, orientación horizontal, márgenes <strong>ninguno</strong></li>
            </ul>
          </div>

          <details className="text-xs text-gray-500 dark:text-surface-500">
            <summary className="cursor-pointer font-semibold text-gray-700 dark:text-surface-300">
              Checklist USB / driver
            </summary>
            <ul className="mt-2 list-disc pl-4 space-y-1">
              {TSC_USB_PRINT_CHECKLIST.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
        </div>
      </div>
    </div>
  )
}