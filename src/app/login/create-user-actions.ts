'use server'

import { createClient } from '@/lib/supabase/server'
import { createSystemUser, type CreateUserData } from '@/app/dashboard/configuracion/usuarios/actions'

export type CreateUserFromLoginInput = {
  adminEmail: string
  adminPassword: string
  newUser: CreateUserData
}

export async function createUserFromLogin(input: CreateUserFromLoginInput) {
  const adminEmail = input.adminEmail?.trim()
  const adminPassword = input.adminPassword

  if (!adminEmail || !adminPassword) {
    return { success: false, error: 'Ingresa las credenciales del Super Admin' }
  }

  const supabase = await createClient()

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: adminEmail,
    password: adminPassword,
  })

  if (signInError) {
    return { success: false, error: 'Credenciales de administrador incorrectas' }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'No se pudo validar al administrador' }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'super_admin') {
    await supabase.auth.signOut()
    return {
      success: false,
      error: 'Solo un Super Admin puede crear usuarios desde el inicio de sesión',
    }
  }

  const result = await createSystemUser(input.newUser)

  await supabase.auth.signOut()

  return result
}