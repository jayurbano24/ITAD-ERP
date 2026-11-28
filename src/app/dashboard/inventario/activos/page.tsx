import { Package, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { getFilteredAssets } from './actions'
import ActivosTable from './components/ActivosTable'

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{ brand?: string; model?: string; type?: string }>
}

export default async function ActivosPage({ searchParams }: PageProps) {
  const params = await searchParams
  const { brand, model, type } = params

  const { data: assets, error } = await getFilteredAssets(brand, model, type)

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/dashboard/inventario"
            className="flex items-center gap-2 text-surface-400 hover:text-white transition-colors mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a Inventario
          </Link>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Package className="w-7 h-7 text-indigo-500" />
            {brand || 'Todos'} {model || ''}
          </h1>
          <p className="text-surface-400 mt-1 text-sm">
            {type && <span className="text-surface-500">{type} · </span>}
            {assets.length} unidades · filtros tipo Excel y paginación 20 / 30 / 50
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
          Error: {error}
        </div>
      )}

      <ActivosTable assets={assets} />
    </div>
  )
}