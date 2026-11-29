import type { CSSProperties } from 'react'
import { createClient } from '@/lib/supabase/server'
import LoginPanel from './login/LoginPanel'

export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  let companyName = 'ITAD ERP'
  let companyTagline = 'Guatemala'
  let primary = '#22c55e'
  let secondary = '#16a34a'

  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('company_settings')
      .select('name, address, primary_color, secondary_color')
      .limit(1)
      .maybeSingle()

    if (!error && data) {
      companyName = data.name || companyName
      companyTagline = data.address || companyTagline
      primary = data.primary_color || primary
      secondary = data.secondary_color || secondary
    }
  } catch (err) {
    console.warn('[login] Sin conexión a Supabase; usando branding por defecto.', err)
  }
  const brandStyles = {
    '--brand-primary': primary,
    '--brand-secondary': secondary
  } as CSSProperties

  return (
    <LoginPanel
      companyName={companyName}
      companyTagline={companyTagline}
      style={brandStyles}
    />
  )
}
