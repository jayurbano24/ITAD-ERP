import { redirect } from 'next/navigation'

/** Ruta legacy: todo el módulo vive bajo el dashboard. */
export default function AuditoriaLegacyRedirect() {
  redirect('/dashboard/auditoria?tab=serie')
}