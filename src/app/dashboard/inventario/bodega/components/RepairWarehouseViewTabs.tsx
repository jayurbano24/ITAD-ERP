'use client'

import Link from 'next/link'
import { ClipboardList, Warehouse } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { RepairStageTab } from './RepairStageTabs'

export type RepairWarehouseView = 'flujo' | 'inventario'

export default function RepairWarehouseViewTabs({
  activeView,
  stageTab,
  flowCount,
  inventoryCount,
  search,
  serials,
}: {
  activeView: RepairWarehouseView
  stageTab: RepairStageTab
  flowCount: number
  inventoryCount: number
  search?: string
  serials?: string
}) {
  const hrefFor = (view: RepairWarehouseView) => {
    const p = new URLSearchParams()
    p.set('warehouse', 'BOD-REP')
    p.set('view', view)
    p.set('tab', stageTab)
    if (search) p.set('search', search)
    if (serials) p.set('serials', serials)
    return `/dashboard/inventario/bodega?${p.toString()}`
  }

  const tabs: {
    id: RepairWarehouseView
    label: string
    count: number
    icon: typeof ClipboardList
    activeClass: string
  }[] = [
    {
      id: 'flujo',
      label: 'Flujo por etapa',
      count: flowCount,
      icon: ClipboardList,
      activeClass:
        'bg-sky-600 text-white border-sky-500 shadow-lg shadow-sky-500/20',
    },
    {
      id: 'inventario',
      label: 'Inventario en bodega',
      count: inventoryCount,
      icon: Warehouse,
      activeClass:
        'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-500/20',
    },
  ]

  return (
    <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-800 pb-3">
      {tabs.map(({ id, label, count, icon: Icon, activeClass }) => (
        <Link
          key={id}
          href={hrefFor(id)}
          className={cn(
            'inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider border transition-all',
            activeView === id
              ? activeClass
              : 'bg-white dark:bg-[#1a1f2e] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-indigo-300'
          )}
        >
          <Icon className="w-4 h-4 shrink-0" />
          {label}
          <span
            className={cn(
              'px-2 py-0.5 rounded-full text-[10px] tabular-nums',
              activeView === id ? 'bg-white/20' : 'bg-gray-100 dark:bg-gray-800'
            )}
          >
            {count}
          </span>
        </Link>
      ))}
    </div>
  )
}