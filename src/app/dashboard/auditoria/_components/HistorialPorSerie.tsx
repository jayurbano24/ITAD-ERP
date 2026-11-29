'use client'

import { useCallback, useState } from 'react'
import { Clock, Package, Search } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

interface EstadoActual {
  serie: string
  resolvedFrom?: { scannedAs: string; matchType: string }
  estatus: string
  bodega: string
  ubicacion: string
  fechaUltimoMovimiento: string
  fechaEnBodega: string
  caja: number | null
  numeroLote: string
  ticket: string
}

interface HistorialItem {
  timestamp: string | null
  status: string
  action: string
  module: string
  user_name: string
  bodega?: string
  location?: string
}

export function HistorialPorSerie() {
  const [serieInput, setSerieInput] = useState('')
  const [serieBusqueda, setSerieBusqueda] = useState('')
  const [historial, setHistorial] = useState<HistorialItem[]>([])
  const [estadoActual, setEstadoActual] = useState<EstadoActual | null>(null)
  const [loadingHistorial, setLoadingHistorial] = useState(false)
  const [loadingEstado, setLoadingEstado] = useState(false)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const buscarPorSerie = useCallback(async () => {
    const serie = (serieInput || '').trim().toUpperCase().replace(/\s+/g, '')
    if (!serie) {
      setMensaje('Ingresa un número de serie o IMEI para buscar.')
      setEstadoActual(null)
      setHistorial([])
      return
    }
    setSerieBusqueda(serie)
    setMensaje(null)
    setLoadingHistorial(true)
    setLoadingEstado(true)
    try {
      const [histRes, estadoRes] = await Promise.all([
        fetch(`/api/auditoria?serie=${encodeURIComponent(serie)}`),
        fetch(`/api/auditoria/estado-actual?serie=${encodeURIComponent(serie)}`),
      ])
      const historialData = histRes.ok ? await histRes.json() : []
      const estadoData = estadoRes.ok ? await estadoRes.json() : null
      setHistorial(Array.isArray(historialData) ? historialData : [])
      const tieneEstado = estadoData && (estadoData.serie || estadoData.estatus !== undefined)
      setEstadoActual(tieneEstado ? estadoData : null)
      if ((!Array.isArray(historialData) || historialData.length === 0) && !tieneEstado) {
        setMensaje('No hay registros ni estado actual para esta serie/IMEI.')
      }
    } catch (e) {
      console.error('Error buscando por serie:', e)
      setMensaje('Error al consultar. Intenta de nuevo.')
      setHistorial([])
      setEstadoActual(null)
    } finally {
      setLoadingHistorial(false)
      setLoadingEstado(false)
    }
  }, [serieInput])

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-surface-900 border border-gray-200 dark:border-surface-800 rounded-2xl p-6 shadow-sm">
        <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 dark:text-surface-400 mb-2">
          Número de serie o IMEI
        </label>
        <div className="flex gap-3">
          <input
            type="text"
            value={serieInput}
            onChange={(e) => setSerieInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && buscarPorSerie()}
            placeholder="Serie completa o sufijo (ej. PF3ADJ1H)"
            className="flex-1 bg-gray-50 dark:bg-surface-950 border border-gray-200 dark:border-surface-700 rounded-xl px-4 py-3 text-gray-900 dark:text-white placeholder:text-gray-400 font-medium focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none"
          />
          <button
            type="button"
            onClick={buscarPorSerie}
            disabled={loadingHistorial || loadingEstado}
            className="px-6 py-3 bg-brand-600 hover:bg-brand-500 text-white rounded-xl font-bold text-sm transition disabled:opacity-50 flex items-center gap-2"
          >
            <Search className="w-4 h-4" />
            Buscar
          </button>
        </div>
      </div>

      {mensaje && !estadoActual && historial.length === 0 && !loadingHistorial && (
        <div className="bg-white dark:bg-surface-900 border border-gray-200 dark:border-surface-800 rounded-2xl p-8 text-center">
          <p className="text-gray-500 dark:text-surface-400">{mensaje}</p>
        </div>
      )}

      {estadoActual && (
        <div className="bg-white dark:bg-surface-900 border border-gray-200 dark:border-surface-800 rounded-2xl p-6 space-y-4 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Package className="w-5 h-5 text-brand-500" />
            Estado actual de la serie
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="Serie / IMEI" value={estadoActual.serie || serieBusqueda} mono />
            <Field label="Estatus" value={estadoActual.estatus || '—'} />
            <Field label="Bodega" value={estadoActual.bodega || '—'} />
            <Field label="Ubicación" value={estadoActual.ubicacion || 'No disponible'} />
            <Field label="Caja" value={estadoActual.caja != null ? String(estadoActual.caja) : '—'} />
            <Field label="Número de lote" value={estadoActual.numeroLote || '—'} />
            <Field label="Ticket" value={estadoActual.ticket || '—'} />
            <Field
              label="Fecha en bodega"
              value={
                estadoActual.fechaEnBodega
                  ? format(new Date(estadoActual.fechaEnBodega), 'dd/MM/yyyy HH:mm', { locale: es })
                  : '—'
              }
            />
          </div>
          {estadoActual.resolvedFrom?.scannedAs &&
            estadoActual.resolvedFrom.scannedAs !== estadoActual.serie && (
              <p className="text-xs text-cyan-600 dark:text-cyan-400">
                Sufijo escaneado: {estadoActual.resolvedFrom.scannedAs}
              </p>
            )}
        </div>
      )}

      {historial.length > 0 && (
        <div className="bg-white dark:bg-surface-900 border border-gray-200 dark:border-surface-800 rounded-2xl overflow-hidden shadow-sm">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white px-6 py-4 border-b border-gray-100 dark:border-surface-800 flex items-center gap-2">
            <Clock className="w-5 h-5 text-brand-500" />
            Historial de eventos
          </h2>
          <div className="divide-y divide-gray-100 dark:divide-surface-800 max-h-[480px] overflow-y-auto">
            {historial.map((item, idx) => (
              <div key={idx} className="px-6 py-4 hover:bg-gray-50 dark:hover:bg-surface-800/50 transition-colors">
                <div className="flex flex-wrap items-center gap-2 text-gray-500 dark:text-surface-400 text-xs mb-1">
                  <span>
                    {item.timestamp
                      ? format(new Date(item.timestamp), 'dd/MM/yyyy HH:mm', { locale: es })
                      : '—'}
                  </span>
                  <span>•</span>
                  <span>{item.module}</span>
                  <span>•</span>
                  <span>{item.user_name}</span>
                </div>
                <p className="text-gray-900 dark:text-white font-medium">{item.action}</p>
                {(item.status || item.bodega || item.location) && (
                  <p className="text-gray-500 dark:text-surface-400 text-xs mt-1">
                    {[item.status, item.bodega, item.location].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-surface-500 mb-1">
        {label}
      </p>
      <p
        className={`text-sm font-bold text-gray-900 dark:text-white ${mono ? 'font-mono' : ''}`}
      >
        {value}
      </p>
    </div>
  )
}