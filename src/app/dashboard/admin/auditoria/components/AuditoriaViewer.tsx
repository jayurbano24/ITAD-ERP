'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
    Search, Filter, Calendar, User, Activity, Box,
    ChevronDown, ChevronUp, Download, Eye, Clock,
    Monitor, Globe, Shield, RefreshCw, X
} from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { cn } from '@/lib/utils'
import { AuditLogDetailed } from '@/lib/types/audit'
import ExcelColumnFilter from '../../../inventario/bodega/components/ExcelColumnFilter'
import BodegaTablePagination from '../../../inventario/bodega/components/BodegaTablePagination'
import {
    auditLogCellValue,
    auditLogMatchesColumnFilters,
    auditLogSortValue,
    collectAuditColumnOptions,
    type AuditViewerColumnId,
} from '../../../auditoria/lib/auditViewerTableFilters'

const AUDIT_PAGE_SIZES = [25, 50, 100] as const

const SHEET_COLUMNS: { id: AuditViewerColumnId; label: string }[] = [
    { id: 'fecha', label: 'Fecha' },
    { id: 'usuario', label: 'Usuario' },
    { id: 'accion', label: 'Acción' },
    { id: 'descripcion', label: 'Descripción' },
    { id: 'referencia', label: 'Ref.' },
]

const STATUS_LABELS: Record<string, string> = {
    open: 'Abierta',
    in_progress: 'En reparación',
    waiting_parts: 'Esperando partes',
    qc_pending: 'QC pendiente',
    completed: 'Completada',
    cancelled: 'Cancelada',
    received: 'Recibido',
    diagnosing: 'Por diagnosticar',
    transfer: 'Traslado',
}

const ACTION_COLORS: Record<string, string> = {
    CREATE: 'bg-emerald-100 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/20',
    UPDATE: 'bg-blue-100 dark:bg-blue-500/10 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-500/20',
    DELETE: 'bg-rose-100 dark:bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/20',
    STATUS_CHANGE: 'bg-amber-100 dark:bg-amber-500/10 text-amber-800 dark:text-amber-400 border-amber-300 dark:border-amber-500/20',
    TRANSFER: 'bg-purple-100 dark:bg-purple-500/10 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-500/20',
}

export const AuditoriaViewer: React.FC = () => {
    const [logs, setLogs] = useState<AuditLogDetailed[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedLog, setSelectedLog] = useState<AuditLogDetailed | null>(null)
    const [filters, setFilters] = useState({
        search: '',
        modulo: '',
        accion: '',
        desde: '',
        hasta: ''
    })
    const [remoteTotal, setRemoteTotal] = useState(0)
    const [columnFilters, setColumnFilters] = useState<Record<string, Set<string> | null>>({})
    const [sortState, setSortState] = useState<{
        columnId: AuditViewerColumnId
        dir: 'asc' | 'desc'
    }>({ columnId: 'fecha', dir: 'desc' })
    const [pageSize, setPageSize] = useState<number>(50)
    const [page, setPage] = useState(1)

    const fetchLogs = useCallback(async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams({
                limit: '500',
                offset: '0',
            })
            if (filters.search.trim()) params.set('search', filters.search.trim())
            if (filters.modulo) params.set('modulo', filters.modulo)
            if (filters.accion) params.set('accion', filters.accion)
            if (filters.desde) params.set('desde', filters.desde)
            if (filters.hasta) params.set('hasta', filters.hasta)
            const res = await fetch(`/api/auditoria/reporte?${params}`)
            const data = await res.json()
            setLogs(data.data || [])
            setRemoteTotal(data.pagination?.total || 0)
        } catch (error) {
            console.error('Error fetching audit logs:', error)
        } finally {
            setLoading(false)
        }
    }, [filters])

    useEffect(() => {
        fetchLogs()
    }, [fetchLogs])

    const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target
        setFilters(prev => ({ ...prev, [name]: value }))
        setPage(1)
    }

    useEffect(() => {
        setPage(1)
    }, [columnFilters, pageSize, logs.length])

    const columnOptions = useMemo(() => {
        const opts = {} as Record<AuditViewerColumnId, string[]>
        for (const col of SHEET_COLUMNS) {
            opts[col.id] = collectAuditColumnOptions(logs, col.id)
        }
        return opts
    }, [logs])

    const activeColumnFilterCount = useMemo(
        () => Object.values(columnFilters).filter((v) => v !== null && v !== undefined).length,
        [columnFilters]
    )

    const filteredLogs = useMemo(() => {
        const filtered = logs.filter((log) => auditLogMatchesColumnFilters(log, columnFilters))
        if (!sortState) return filtered
        const factor = sortState.dir === 'asc' ? 1 : -1
        return [...filtered].sort((a, b) => {
            const va = auditLogSortValue(a, sortState.columnId)
            const vb = auditLogSortValue(b, sortState.columnId)
            return va.localeCompare(vb, 'es', { numeric: true, sensitivity: 'base' }) * factor
        })
    }, [logs, columnFilters, sortState])

    const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize))
    const safePage = Math.min(page, totalPages)
    const pageFrom = filteredLogs.length === 0 ? 0 : (safePage - 1) * pageSize + 1
    const pageTo = Math.min(safePage * pageSize, filteredLogs.length)
    const pagedLogs = filteredLogs.slice((safePage - 1) * pageSize, safePage * pageSize)

    const setColumnSort = useCallback((columnId: AuditViewerColumnId, dir: 'asc' | 'desc') => {
        setSortState({ columnId, dir })
        setPage(1)
    }, [])

    const formatFieldLabel = (key: string) =>
        key
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase())

    const isOldNewPair = (value: unknown): value is { old?: unknown; new?: unknown } =>
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        ('old' in value || 'new' in value)

    const formatScalar = (val: unknown) => {
        if (val === null || val === undefined || val === '') return '—'
        if (typeof val === 'object') return JSON.stringify(val)
        return String(val)
    }

    const formatDisplayValue = (fieldKey: string, val: unknown) => {
        const raw = formatScalar(val)
        if (raw === '—') return raw
        if (fieldKey === 'status' || fieldKey.endsWith('_status')) {
            const key = String(val).toLowerCase()
            return STATUS_LABELS[key] ?? raw
        }
        return raw
    }

    const isEmptyChange = (val: unknown) =>
        val === null || val === undefined || val === ''

    const renderDiff = (changes: Record<string, unknown>, logAction?: string) => {
        const entries = Object.entries(changes)
        if (entries.length === 0) return null

        const scalarOnly = entries.every(([, v]) => !isOldNewPair(v))

        if (scalarOnly) {
            return (
                <div className="border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden text-xs">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-gray-50 dark:bg-[#0f1419] border-b border-gray-200 dark:border-gray-800">
                                <th className="text-left px-3 py-2 font-bold uppercase tracking-wide text-[9px] text-gray-500">Campo</th>
                                <th className="text-left px-3 py-2 font-bold uppercase tracking-wide text-[9px] text-gray-500">Valor</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                            {entries.map(([key, value]) => (
                                <tr key={key}>
                                    <td className="px-3 py-2 font-semibold text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                        {formatFieldLabel(key)}
                                    </td>
                                    <td className="px-3 py-2 font-mono text-gray-900 dark:text-white break-all">
                                        {formatDisplayValue(key, value)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )
        }

        return (
            <div className="space-y-2">
                {entries.map(([key, value]) => {
                    if (!isOldNewPair(value)) {
                        return (
                            <div
                                key={key}
                                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-gray-50 dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 text-xs"
                            >
                                <span className="font-semibold text-gray-500 dark:text-gray-400">{formatFieldLabel(key)}</span>
                                <span className="font-mono text-gray-900 dark:text-white">
                                    {formatDisplayValue(key, value)}
                                </span>
                            </div>
                        )
                    }
                    const oldV = formatDisplayValue(key, value.old)
                    const newV = formatDisplayValue(key, value.new)
                    if (oldV === newV && oldV === '—') return null

                    const initialSnapshot =
                        (logAction === 'CREATE' || isEmptyChange(value.old)) &&
                        !isEmptyChange(value.new) &&
                        isEmptyChange(value.old)

                    if (initialSnapshot) {
                        return (
                            <div
                                key={key}
                                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/50 dark:bg-emerald-500/5 text-xs"
                            >
                                <span className="font-semibold text-gray-600 dark:text-gray-300">
                                    {formatFieldLabel(key)} inicial
                                </span>
                                <span className="font-semibold text-gray-900 dark:text-white">{newV}</span>
                            </div>
                        )
                    }

                    return (
                        <div
                            key={key}
                            className="rounded-lg border border-gray-200 dark:border-gray-800 overflow-hidden text-xs"
                        >
                            <div className="px-3 py-1.5 bg-gray-50 dark:bg-[#0f1419] font-bold text-[9px] uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                                {formatFieldLabel(key)}
                            </div>
                            <div className="grid grid-cols-2 divide-x divide-gray-200 dark:divide-gray-800">
                                <div className="px-3 py-2">
                                    <span className="text-[8px] uppercase text-red-500 font-bold">Anterior</span>
                                    <p className="font-mono text-gray-500 line-through mt-0.5">{oldV}</p>
                                </div>
                                <div className="px-3 py-2">
                                    <span className="text-[8px] uppercase text-emerald-600 font-bold">Nuevo</span>
                                    <p className="font-mono text-gray-900 dark:text-white font-semibold mt-0.5">{newV}</p>
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>
        )
    }

    return (
        <div className="space-y-3">
            {/* Header & Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 dark:border-gray-800 pb-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 bg-indigo-600 dark:bg-indigo-600 rounded-xl shadow-md shadow-indigo-500/15 shrink-0">
                        <Shield className="w-5 h-5 text-white" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-lg font-bold text-gray-900 dark:text-white tracking-tight truncate">
                            Auditoría del Sistema
                        </h1>
                        <p className="text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wider text-[9px]">
                            Trazabilidad
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => {/* Export Logic */ }}
                    className="flex items-center justify-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-lg transition-all text-[11px] font-bold uppercase tracking-wide shrink-0"
                >
                    <Download className="w-3.5 h-3.5" />
                    Exportar
                </button>
            </div>

            {/* Filters Bar */}
            <div className="bg-gray-50 dark:bg-[#1a1f2e] border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
                <div className="relative group lg:col-span-1">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                    <input
                        type="text"
                        name="search"
                        placeholder="Buscar log..."
                        value={filters.search}
                        onChange={handleFilterChange}
                        className="w-full h-9 bg-white dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 rounded-lg pl-8 pr-2 text-xs font-medium text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-indigo-500/50"
                    />
                </div>
                <select
                    name="modulo"
                    value={filters.modulo}
                    onChange={handleFilterChange}
                    className="h-9 bg-white dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 rounded-lg px-2 text-xs font-medium text-gray-900 dark:text-white focus:outline-none focus:border-indigo-500/50 appearance-none cursor-pointer"
                >
                    <option value="">Módulos (Todos)</option>
                    <option value="WAREHOUSE">Bodega</option>
                    <option value="TICKETS">Tickets</option>
                    <option value="WORKSHOP">Taller</option>
                </select>
                <select
                    name="accion"
                    value={filters.accion}
                    onChange={handleFilterChange}
                    className="h-9 bg-white dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 rounded-lg px-2 text-xs font-medium text-gray-900 dark:text-white focus:outline-none focus:border-indigo-500/50 appearance-none cursor-pointer"
                >
                    <option value="">Acciones (todas)</option>
                    <option value="CREATE">Creación</option>
                    <option value="UPDATE">Actualización</option>
                    <option value="TRANSFER">Traslado / bodega</option>
                    <option value="DELETE">Eliminación</option>
                    <option value="STATUS_CHANGE">Cambio de estado</option>
                </select>
                <button
                    type="button"
                    onClick={() => {
                        setFilters({ search: '', modulo: '', accion: '', desde: '', hasta: '' })
                        setColumnFilters({})
                        setPage(1)
                    }}
                    className="h-9 bg-white dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 rounded-lg px-2 text-[11px] font-semibold text-gray-600 dark:text-gray-300 hover:border-indigo-500/40 transition-all"
                >
                    Limpiar todo
                </button>
                <input
                    type="date"
                    name="desde"
                    value={filters.desde}
                    onChange={handleFilterChange}
                    className="h-9 bg-white dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 rounded-lg px-2 text-xs font-medium text-gray-900 dark:text-white focus:outline-none focus:border-indigo-500/50 cursor-pointer"
                />
                <input
                    type="date"
                    name="hasta"
                    value={filters.hasta}
                    onChange={handleFilterChange}
                    className="h-9 bg-white dark:bg-[#0f1419] border border-gray-200 dark:border-gray-800 rounded-lg px-2 text-xs font-medium text-gray-900 dark:text-white focus:outline-none focus:border-indigo-500/50 cursor-pointer"
                />
            </div>

            {activeColumnFilterCount > 0 && (
                <p className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 px-0.5">
                    Filtros de columna activos: {activeColumnFilterCount} — usa el icono{' '}
                    <Filter className="inline w-3 h-3" /> en cada encabezado o «Limpiar todo».
                </p>
            )}

            {remoteTotal > logs.length && !loading && (
                <p className="text-[10px] text-amber-700 dark:text-amber-400 px-0.5">
                    Mostrando los primeros {logs.length} de {remoteTotal} registros del servidor. Acota fechas o
                    búsqueda para filtrar columnas con precisión.
                </p>
            )}

            {/* Logs Table */}
            <div className="bg-white dark:bg-[#1a1f2e] border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto max-h-[calc(100vh-16rem)] overflow-y-auto">
                    <table className="w-full text-xs table-fixed min-w-[900px]">
                        <thead className="sticky top-0 z-10">
                            <tr className="bg-gray-50 dark:bg-[#0f1419] border-b border-gray-100 dark:border-gray-800">
                                {SHEET_COLUMNS.map((col) => (
                                    <th
                                        key={col.id}
                                        className={cn(
                                            'px-2 py-1.5 text-left text-[9px] font-bold uppercase tracking-wide text-gray-600 dark:text-gray-400',
                                            col.id === 'fecha' && 'w-[7.5rem]',
                                            col.id === 'usuario' && 'w-[9.5rem]',
                                            col.id === 'accion' && 'w-[6.5rem]',
                                            col.id === 'referencia' && 'w-[8.5rem]'
                                        )}
                                    >
                                        <ExcelColumnFilter
                                            label={col.label}
                                            options={columnOptions[col.id]}
                                            selected={columnFilters[col.id] ?? null}
                                            onChange={(next) => {
                                                setColumnFilters((prev) => ({ ...prev, [col.id]: next }))
                                                setPage(1)
                                            }}
                                            sortDir={
                                                sortState?.columnId === col.id ? sortState.dir : null
                                            }
                                            onSort={(dir) => setColumnSort(col.id, dir)}
                                            labelClassName="text-[9px] font-bold uppercase tracking-wide text-gray-600 dark:text-gray-400"
                                            inactiveFilterClassName="border-transparent text-gray-400 dark:text-gray-500 hover:border-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                                        />
                                    </th>
                                ))}
                                <th className="w-10 px-1 py-1.5" aria-label="Ver detalle" />
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800/60">
                            {loading ? (
                                Array(8).fill(0).map((_, i) => (
                                    <tr key={i} className="animate-pulse">
                                        <td colSpan={6} className="px-3 py-2 h-9 bg-surface-900/30" />
                                    </tr>
                                ))
                            ) : pagedLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-3 py-8 text-center text-surface-500 space-y-1">
                                        <p className="font-bold text-gray-600 dark:text-gray-400">
                                            {logs.length === 0
                                                ? 'No se encontraron registros con estos filtros'
                                                : 'Ningún registro coincide con los filtros de columna'}
                                        </p>
                                        <p className="text-xs text-gray-400 dark:text-gray-500 max-w-md mx-auto">
                                            Usa el icono de filtro en cada columna o «Limpiar todo».
                                        </p>
                                    </td>
                                </tr>
                            ) : pagedLogs.map((log) => (
                                <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-[#242936] transition-colors group">
                                    <td className="px-3 py-1.5 align-middle whitespace-nowrap">
                                        <span className="text-[11px] text-gray-800 dark:text-gray-200 font-mono tabular-nums">
                                            {format(new Date(log.created_at), 'dd/MM/yy HH:mm', { locale: es })}
                                        </span>
                                    </td>
                                    <td className="px-3 py-1.5 align-middle">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <User className="w-3 h-3 text-indigo-500 shrink-0" aria-hidden />
                                            <div className="min-w-0 leading-tight">
                                                <span className="block text-[11px] text-gray-900 dark:text-white font-semibold truncate" title={log.user_name || 'Sistema'}>
                                                    {log.user_name || 'Sistema'}
                                                </span>
                                                {log.user_role && (
                                                    <span className="block text-[8px] text-indigo-600/90 dark:text-indigo-400 uppercase truncate">
                                                        {log.user_role}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-3 py-1.5 align-middle">
                                        <span
                                            className={cn(
                                                'inline-block px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wide max-w-full truncate',
                                                ACTION_COLORS[log.action] || 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400 border-gray-200 dark:border-gray-700'
                                            )}
                                            title={log.action}
                                        >
                                            {log.action}
                                        </span>
                                    </td>
                                    <td className="px-3 py-1.5 align-middle">
                                        <p className="text-[11px] text-gray-700 dark:text-gray-300 line-clamp-1 leading-snug" title={log.description}>
                                            {log.description}
                                        </p>
                                    </td>
                                    <td className="px-3 py-1.5 align-middle">
                                        <span className="text-[10px] text-indigo-700 dark:text-indigo-300 font-mono truncate block" title={log.entity_reference || 'N/A'}>
                                            {log.entity_reference || '—'}
                                        </span>
                                    </td>
                                    <td className="px-1 py-1.5 text-center align-middle">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedLog(log)}
                                            className="p-1 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-md transition-colors"
                                            aria-label="Ver detalle"
                                        >
                                            <Eye className="w-3.5 h-3.5" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <BodegaTablePagination
                    sectionKey="audit-global"
                    filteredCount={filteredLogs.length}
                    pageFrom={pageFrom}
                    pageTo={pageTo}
                    pageSize={pageSize}
                    pageSizeOptions={AUDIT_PAGE_SIZES}
                    countLabel="registros"
                    onPageSizeChange={(size) => {
                        if ((AUDIT_PAGE_SIZES as readonly number[]).includes(size)) {
                            setPageSize(size)
                            setPage(1)
                        }
                    }}
                    safePage={safePage}
                    totalPages={totalPages}
                    onPageChange={setPage}
                />
            </div>

            {/* Detailed Sidebar/Modal */}
            {selectedLog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/70 backdrop-blur-md">
                    <div className="relative max-h-[90vh] w-full max-w-xl bg-white dark:bg-[#1a1f2e] border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="p-5 space-y-4">
                            {/* Close & Title */}
                            <div className="flex justify-between items-start gap-2">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={cn('p-2 rounded-lg border shrink-0', ACTION_COLORS[selectedLog.action])}>
                                        <Activity className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase">Detalle de actividad</h2>
                                        <p className="text-indigo-600 dark:text-indigo-400 text-[10px] font-mono">
                                            {selectedLog.id.slice(0, 8).toUpperCase()}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedLog(null)}
                                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="border-l-2 border-brand-500 pl-3 space-y-0.5">
                                <p className="text-xs text-gray-700 dark:text-gray-300 leading-snug">
                                    {selectedLog.description}
                                </p>
                                {selectedLog.entity_reference && (
                                    <p className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400">
                                        Ref. {selectedLog.entity_reference}
                                    </p>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-2.5 space-y-1">
                                    <p className="text-[9px] font-bold uppercase text-gray-500 flex items-center gap-1">
                                        <User className="w-3 h-3" /> Usuario
                                    </p>
                                    <p className="font-semibold text-gray-900 dark:text-white">{selectedLog.user_name || 'Sistema'}</p>
                                    <p className="text-[10px] text-gray-500 truncate">{selectedLog.user_email || '—'}</p>
                                </div>
                                <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-2.5 space-y-1">
                                    <p className="text-[9px] font-bold uppercase text-gray-500">Contexto</p>
                                    <p className="text-[10px]">
                                        <span className="text-gray-500">Módulo:</span>{' '}
                                        <span className="font-semibold">{selectedLog.module}</span>
                                    </p>
                                    <p className="text-[10px]">
                                        <span className="text-gray-500">Acción:</span>{' '}
                                        <span className="font-semibold">{selectedLog.action}</span>
                                    </p>
                                    {(selectedLog.ip_address || selectedLog.user_agent) && (
                                        <p className="text-[10px] text-gray-400 truncate" title={selectedLog.user_agent || undefined}>
                                            {selectedLog.ip_address ? `IP ${selectedLog.ip_address}` : 'Sin IP'}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <h3 className="text-[10px] font-bold text-gray-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                                    <RefreshCw className="w-3.5 h-3.5 text-indigo-500" /> Cambios registrados
                                </h3>
                                {selectedLog.changes_summary &&
                                Object.keys(selectedLog.changes_summary).length > 0 ? (
                                    renderDiff(
                                        selectedLog.changes_summary as Record<string, unknown>,
                                        selectedLog.action
                                    )
                                ) : (
                                    <p className="text-xs text-gray-500 py-3 text-center border border-dashed border-gray-300 dark:border-gray-700 rounded-lg">
                                        Sin detalle de campos; la descripción resume el evento.
                                    </p>
                                )}
                            </div>

                            <div className="border-t border-gray-100 dark:border-gray-800 pt-3">
                                <div className="flex flex-wrap items-center gap-4 text-gray-400 dark:text-gray-500 text-[9px] font-bold uppercase tracking-wide">
                                    <div className="flex items-center gap-2">
                                        <Clock className="w-4 h-4 text-indigo-500" />
                                        {format(new Date(selectedLog.created_at), "eeee, d 'de' MMMM 'a' 'las' HH:mm", { locale: es })}
                                    </div>
                                    {selectedLog.entity_type && (
                                        <div className="flex items-center gap-2">
                                            <Shield className="w-3.5 h-3.5 text-emerald-500" />
                                            {selectedLog.entity_type}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
