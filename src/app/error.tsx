'use client'

import { useEffect } from 'react'

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[AppError]', error)
  }, [error])

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0f1419] px-4">
      <div
        className="max-w-md w-full rounded-2xl border border-gray-800 bg-[#1a1f2e] p-8 text-center shadow-xl"
        role="alert"
      >
        <h1 className="text-lg font-bold text-white mb-2">Algo salió mal</h1>
        <p className="text-sm text-gray-400 mb-6">
          Ocurrió un error al cargar esta página. Puede deberse a una sesión caducada o a una
          actualización reciente del código.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-500"
          >
            Reintentar
          </button>
          <a
            href="/"
            className="px-4 py-2 rounded-xl border border-gray-700 text-gray-200 text-sm font-semibold hover:bg-gray-800"
          >
            Ir al inicio de sesión
          </a>
        </div>
      </div>
    </div>
  )
}