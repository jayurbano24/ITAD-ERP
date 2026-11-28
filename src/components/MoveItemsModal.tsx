'use client'

import { useState, useEffect } from 'react'
import { Warehouse, X, ArrowRight, Truck } from 'lucide-react'
import {
  WAREHOUSE_DESTRUCTION,
  WAREHOUSE_HARVESTING,
  WAREHOUSE_LABELS,
  WAREHOUSE_PENDING_WIPE,
  WAREHOUSE_RECEIVING,
  WAREHOUSE_REMARKETING,
  WAREHOUSE_REPAIR,
  WAREHOUSE_REPLACEMENT,
  WAREHOUSE_VALUATION,
} from '@/lib/inventario/warehouseCodes'

type MoveItemsModalProps = {
    isOpen: boolean
    onClose: () => void
    selectedAssets: { id: string; serial_number: string | null; warehouse_code?: string | null }[]
    currentWarehouseCode?: string
    onMoveSuccess: () => void
}

function destinationAlreadyHasAllAssets(
    code: string,
    assets: { warehouse_code?: string | null }[]
): boolean {
    if (assets.length === 0) return false
    return assets.every((a) => a.warehouse_code != null && a.warehouse_code === code)
}

const WAREHOUSES = [
    { code: WAREHOUSE_RECEIVING, name: WAREHOUSE_LABELS[WAREHOUSE_RECEIVING] },
    { code: WAREHOUSE_PENDING_WIPE, name: WAREHOUSE_LABELS[WAREHOUSE_PENDING_WIPE] },
    { code: WAREHOUSE_REPAIR, name: WAREHOUSE_LABELS[WAREHOUSE_REPAIR] },
    { code: WAREHOUSE_REMARKETING, name: WAREHOUSE_LABELS[WAREHOUSE_REMARKETING] },
    { code: WAREHOUSE_REPLACEMENT, name: WAREHOUSE_LABELS[WAREHOUSE_REPLACEMENT] },
    { code: WAREHOUSE_VALUATION, name: WAREHOUSE_LABELS[WAREHOUSE_VALUATION] },
    { code: WAREHOUSE_HARVESTING, name: WAREHOUSE_LABELS[WAREHOUSE_HARVESTING] },
    { code: WAREHOUSE_DESTRUCTION, name: WAREHOUSE_LABELS[WAREHOUSE_DESTRUCTION] },
]

export default function MoveItemsModal({ isOpen, onClose, selectedAssets, currentWarehouseCode, onMoveSuccess }: MoveItemsModalProps) {
    const [destination, setDestination] = useState('')
    const [reason, setReason] = useState('')
    const [correlative, setCorrelative] = useState('')
    const [fetchingCorrelative, setFetchingCorrelative] = useState(false)
    // Initialize with current date-time in local format for datetime-local input (YYYY-MM-DDThh:mm)
    const [transferDate, setTransferDate] = useState(() => {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        return now.toISOString().slice(0, 16);
    })
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (isOpen) {
            setDestination('')
            setReason('')
            setFetchingCorrelative(true)
            fetch('/api/inventario/bodega/next-correlative')
                .then(res => res.json())
                .then(data => {
                    if (data.correlative) {
                        setCorrelative(data.correlative)
                    }
                })
                .catch(err => console.error('Error fetching correlative:', err))
                .finally(() => setFetchingCorrelative(false))
        }
    }, [isOpen])

    useEffect(() => {
        if (!isOpen || destination) return
        const originCodes = new Set(
            selectedAssets.map((a) => a.warehouse_code).filter((c): c is string => Boolean(c))
        )
        if (originCodes.size === 1 && originCodes.has('BOD-VAL')) {
            setDestination('BOD-REM')
        }
    }, [isOpen, destination, selectedAssets])

    if (!isOpen) return null

    const availableWarehouses = WAREHOUSES.filter((wh) => {
        if (selectedAssets.length > 0) {
            return !destinationAlreadyHasAllAssets(wh.code, selectedAssets)
        }
        return wh.code !== currentWarehouseCode
    })

    const allSelectedAlreadyInRemarketing =
        selectedAssets.length > 0 && destinationAlreadyHasAllAssets('BOD-REM', selectedAssets)


    const handleMove = async () => {
        if (!destination) return alert('Selecciona una bodega de destino')
        if (destinationAlreadyHasAllAssets(destination, selectedAssets)) {
            return alert('Los equipos seleccionados ya están en esa bodega.')
        }

        setLoading(true)
        try {
            // Por Reparación alimenta Diagnóstico: crear OS + mover a BOD-REP
            const endpoint =
                destination === 'BOD-REP'
                    ? '/api/inventario/bodega/send-to-repair'
                    : '/api/inventario/bodega/move-assets'

            const payload =
                destination === 'BOD-REP'
                    ? { assetIds: selectedAssets.map((a) => a.id) }
                    : {
                          assetIds: selectedAssets.map((a) => a.id),
                          destinationWarehouseCode: destination,
                          reason,
                          correlative,
                          transferDate: transferDate ? new Date(transferDate).toISOString() : undefined,
                      }

            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            })

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.error || 'Error al mover los equipos')
            }

            if (data.movementsRecorded === false) {
                alert(
                    'Traslado guardado, pero no se registró el correlativo en el historial. Revise permisos o intente de nuevo.'
                )
            }

            if (data.correlative) {
                setCorrelative(data.correlative)
            }

            onMoveSuccess()
            onClose()
        } catch (error) {
            alert(error instanceof Error ? error.message : 'Error al realizar el traslado')
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm">
            <div className="bg-surface-900 border border-surface-800 rounded-xl w-full max-w-md shadow-2xl max-h-[min(90vh,640px)] flex flex-col">
                <div className="flex justify-between items-center gap-2 px-4 py-3 border-b border-surface-800 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="p-1.5 bg-indigo-500/20 rounded-lg shrink-0">
                            <Truck className="w-4 h-4 text-indigo-400" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-base font-semibold text-white truncate">Traslado de Bodega</h3>
                            <p className="text-surface-500 text-xs">
                                {selectedAssets.length === 1
                                    ? '1 equipo seleccionado'
                                    : `${selectedAssets.length} equipos seleccionados`}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-surface-400 hover:text-white transition-colors p-1 rounded-md"
                        aria-label="Cerrar"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="px-4 py-3 space-y-3 overflow-y-auto flex-1 min-h-0">
                    {/* Lista de Software/Hardware/Series a mover */}
                    <div className="rounded-lg border border-surface-800/50 bg-surface-950/50 px-2.5 py-2 max-h-20 overflow-y-auto">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-surface-500 mb-1.5">
                            Series ({selectedAssets.length})
                        </p>
                        <div className="flex flex-wrap gap-1">
                            {selectedAssets.map((asset) => (
                                <span
                                    key={asset.id}
                                    className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[11px] font-mono"
                                >
                                    {asset.serial_number || 'S/N'}
                                </span>
                            ))}
                        </div>
                    </div>

                    {allSelectedAlreadyInRemarketing && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] leading-snug text-amber-200">
                            Ya están en <strong>Remarketing</strong>. Para enviar desde valorización, use{' '}
                            <strong>BOD-VAL</strong> y destino Remarketing.
                        </div>
                    )}

                    <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wide text-surface-500 mb-1.5">
                            Bodega destino
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                            {availableWarehouses.map((wh) => (
                                <label
                                    key={wh.code}
                                    className={`
                    flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg border cursor-pointer transition-all
                    ${destination === wh.code
                                            ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300'
                                            : 'bg-surface-950 border-surface-800 text-surface-400 hover:bg-surface-800'
                                        }
                  `}
                                >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <input
                                            type="radio"
                                            name="destination"
                                            value={wh.code}
                                            checked={destination === wh.code}
                                            onChange={(e) => setDestination(e.target.value)}
                                            className="sr-only"
                                        />
                                        <Warehouse className="w-3 h-3 shrink-0" />
                                        <span className="font-medium text-xs leading-tight truncate">{wh.name}</span>
                                    </div>
                                    {destination === wh.code && (
                                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" aria-hidden />
                                    )}
                                </label>
                            ))}
                        </div>
                        {destination === 'BOD-REP' && (
                            <p className="mt-1.5 text-[10px] text-amber-300/90 leading-snug">
                                Se crearán OS abiertas en Diagnóstico.
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wide text-surface-500 mb-1.5">
                            Motivo (opcional)
                        </label>
                        <textarea
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            rows={2}
                            className="w-full bg-surface-950 border border-surface-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500 resize-none"
                            placeholder="Ej. Clasificación finalizada…"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="block text-[10px] font-semibold uppercase tracking-wide text-surface-500 mb-1.5">
                                Correlativo
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={correlative}
                                    readOnly
                                    disabled
                                    className="w-full bg-surface-900 border border-surface-700/50 rounded-lg px-2.5 py-1.5 text-xs text-surface-400 font-mono cursor-not-allowed focus:outline-none"
                                    placeholder="…"
                                />
                                {fetchingCorrelative && (
                                    <div className="absolute right-2 top-1/2 -translate-y-1/2">
                                        <div className="w-3 h-3 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                                    </div>
                                )}
                            </div>
                        </div>
                        <div>
                            <label className="block text-[10px] font-semibold uppercase tracking-wide text-surface-500 mb-1.5">
                                Fecha
                            </label>
                            <input
                                type="datetime-local"
                                value={transferDate}
                                onChange={(e) => setTransferDate(e.target.value)}
                                className="w-full bg-surface-950 border border-surface-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>
                </div>

                <div className="flex gap-2 px-4 py-3 border-t border-surface-800 shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-white rounded-lg text-xs font-medium transition-colors"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={handleMove}
                        disabled={loading || !destination}
                        className="flex-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
                    >
                        {loading ? 'Procesando…' : (
                            <>
                                <span>Confirmar</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    )
}
