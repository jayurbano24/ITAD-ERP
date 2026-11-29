import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { supabaseFetch } from '@/lib/supabase/config'

// Configuración de Supabase para middleware (no puede importar desde ./lib)
const supabaseConfig = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://lgtpleuvpaohrrgdkkkx.supabase.co',
  anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxndHBsZXV2cGFvaHJyZ2Rra2t4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM0MTg0NDcsImV4cCI6MjEwODk5NDQ0N30.8HmA9amCcfLnNoxlllamkD-tHAFJVZ8OwIe92f3ycc0',
}

/**
 * Middleware para manejar la autenticación de Supabase
 * Refresca tokens expirados automáticamente
 */
export async function middleware(request: NextRequest) {
  const isServerAction =
    request.method === 'POST' &&
    (request.headers.has('Next-Action') || request.headers.has('next-action'))

  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    supabaseConfig.url,
    supabaseConfig.anonKey,
    {
      global: { fetch: supabaseFetch },
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  let user: { id: string } | null = null
  try {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()
    user = authUser
  } catch (err) {
    console.warn('[middleware] Supabase no alcanzable; se continúa sin sesión.', err)
  }

  // Rutas protegidas - redirigir a login si no hay usuario
  const protectedRoutes = ['/dashboard', '/inventory', '/tickets', '/admin']
  const isProtectedRoute = protectedRoutes.some(route =>
    request.nextUrl.pathname.startsWith(route)
  )

  const enforceSingleSession =
    process.env.ENFORCE_SINGLE_SESSION === 'true' ||
    (process.env.ENFORCE_SINGLE_SESSION !== 'false' &&
      process.env.NODE_ENV === 'production')

  if (user && isProtectedRoute && !isServerAction) {
    // 1. CONTROL DE SESIÓN ÚNICA (PC vs PC) — desactivado en desarrollo local por defecto
    const deviceId = request.cookies.get('device-id')?.value

    // Obtener perfil para verificar deviceId y rol
    let profile: { current_device_id: string | null; role: string } | null = null
    try {
      const { data } = await supabase
        .from('profiles')
        .select('current_device_id, role')
        .eq('id', user.id)
        .single()
      profile = data
    } catch (err) {
      console.warn('[middleware] No se pudo leer perfil (red/Supabase).', err)
    }

    if (profile) {
      const profileDevice = profile.current_device_id || null
      // Cookie perdida (recarga, otro tab): re-sincronizar sin cerrar sesión
      if (profileDevice && !deviceId) {
        supabaseResponse.cookies.set('device-id', profileDevice, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 60 * 60 * 24 * 7,
        })
      } else if (
        enforceSingleSession &&
        profileDevice &&
        deviceId &&
        profileDevice !== deviceId
      ) {
        console.warn(`Sesión invalidada para el usuario ${user.id}: ID de dispositivo no coincide.`)

        await supabase.auth.signOut()

        const url = request.nextUrl.clone()
        url.pathname = '/'
        url.searchParams.set('error', 'SessionInvalidated')
        url.searchParams.set(
          'message',
          'Tu cuenta ha iniciado sesión en otro dispositivo.'
        )
        const response = NextResponse.redirect(url)
        response.cookies.delete('device-id')
        return response
      } else if (
        !enforceSingleSession &&
        profileDevice &&
        deviceId &&
        profileDevice !== deviceId
      ) {
        // Dev / multi-entorno: alinear cookie con el navegador actual sin cerrar sesión
        supabaseResponse.cookies.set('device-id', deviceId, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 60 * 60 * 24 * 7,
        })
      }

      // 2. PROTECCIÓN POR ROLES (RBAC)
      // Ejemplo: Solo super_admin y logistics pueden entrar a /dashboard/configuracion
      if (request.nextUrl.pathname.startsWith('/dashboard/configuracion') &&
        profile.role !== 'super_admin') {
        const url = request.nextUrl.clone()
        url.pathname = '/dashboard'
        return NextResponse.redirect(url)
      }
    }
  }

  if (!user && isProtectedRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  if (process.env.NODE_ENV === 'development') {
    supabaseResponse.headers.set('Cache-Control', 'no-store, must-revalidate')
    supabaseResponse.headers.set('Pragma', 'no-cache')
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * Match solo rutas de la aplicación, no archivos estáticos
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

