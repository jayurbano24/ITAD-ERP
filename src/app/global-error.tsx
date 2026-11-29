'use client'

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="es">
      <body className="min-h-screen flex items-center justify-center bg-[#0f1419] text-white px-4">
        <div className="text-center">
          <h1 className="text-lg font-bold mb-2">Error crítico</h1>
          <p className="text-sm text-gray-400 mb-6 max-w-sm text-center">
            No se pudo renderizar la aplicación. Recargue o vuelva al login.
          </p>
          <div className="flex gap-3 justify-center">
            <button
              type="button"
              onClick={() => reset()}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-sm font-semibold"
            >
              Reintentar
            </button>
            <a href="/" className="px-4 py-2 rounded-xl border border-gray-600 text-sm font-semibold">
              Login
            </a>
          </div>
        </div>
      </body>
    </html>
  )
}