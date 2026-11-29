'use client'

import { useEffect } from 'react'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[DashboardError]', error)
  }, [error])

  return (
    <div className="min-h-[50vh] flex items-center justify-center p-8">
      <div className="max-w-md w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#1a1f2e] p-6 text-center">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
          Error en el panel
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          No se pudo cargar esta sección. Pruebe recargar o volver al inicio.
        </p>
        <div className="flex gap-3 justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
          >
            Reintentar
          </button>
          <a
            href="/dashboard"
            className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-semibold"
          >
            Ir al dashboard
          </a>
        </div>
      </div>
    </div>
  )
}