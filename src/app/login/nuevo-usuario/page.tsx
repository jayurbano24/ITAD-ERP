import type { CSSProperties } from 'react'
import { createClient } from '@/lib/supabase/server'
import { CreateUserLoginForm } from './CreateUserLoginForm'

export const dynamic = 'force-dynamic'

export default async function NuevoUsuarioPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('company_settings')
    .select('name, primary_color, secondary_color')
    .limit(1)
    .single()

  const companyName = data?.name || 'ITAD ERP'
  const brandStyles = {
    '--brand-primary': data?.primary_color || '#22c55e',
    '--brand-secondary': data?.secondary_color || '#16a34a',
  } as CSSProperties

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6 bg-grid-pattern relative overflow-hidden"
      style={brandStyles}
    >
      <div className="w-full max-w-lg relative z-10 animate-slide-up">
        <p className="text-center text-surface-500 text-xs mb-4 uppercase tracking-widest">{companyName}</p>
        <CreateUserLoginForm />
      </div>
    </div>
  )
}