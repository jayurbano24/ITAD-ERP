'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Shield,
  User,
  UserPlus,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { createUserFromLogin } from '../create-user-actions'

const ROLES = [
  { value: 'logistics', label: 'Logística' },
  { value: 'tech_lead', label: 'Técnico Lead' },
  { value: 'technician', label: 'Técnico' },
  { value: 'sales_agent', label: 'Ventas' },
  { value: 'warehouse', label: 'Bodega' },
  { value: 'super_admin', label: 'Super Admin' },
] as const

export function CreateUserLoginForm() {
  const [showAdminPw, setShowAdminPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<string>('technician')

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (!fullName.trim() || !email.trim() || !password) {
      setError('Completa todos los datos del nuevo usuario')
      setLoading(false)
      return
    }
    if (password.length < 6) {
      setError('La contraseña del nuevo usuario debe tener al menos 6 caracteres')
      setLoading(false)
      return
    }

    const result = await createUserFromLogin({
      adminEmail,
      adminPassword,
      newUser: { email: email.trim(), password, fullName: fullName.trim(), role },
    })

    setLoading(false)
    if (result.success) {
      setSuccess(true)
    } else {
      setError(result.error || 'No se pudo crear el usuario')
    }
  }

  if (success) {
    return (
      <div className="card-glass p-8 bg-surface-900/60 backdrop-blur-md border border-surface-800 shadow-xl text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/20 flex items-center justify-center">
          <CheckCircle className="w-8 h-8 text-emerald-400" />
        </div>
        <h2 className="text-xl font-bold text-white">Usuario creado</h2>
        <p className="text-surface-400 text-sm">
          <span className="text-white font-semibold">{fullName}</span> ya puede iniciar sesión con su
          correo y contraseña.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 w-full btn-primary mt-4"
        >
          Volver al inicio de sesión
        </Link>
      </div>
    )
  }

  return (
    <div className="card-glass p-6 sm:p-8 bg-surface-900/60 backdrop-blur-md border border-surface-800 shadow-xl space-y-6">
      <div className="space-y-1">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-surface-500 hover:text-brand-400 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver al login
        </Link>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <UserPlus className="w-6 h-6 text-brand-400" />
          Crear usuario
        </h2>
        <p className="text-surface-400 text-sm">
          Requiere validación de un <span className="text-brand-400 font-medium">Super Admin</span>.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <fieldset className="space-y-3 rounded-xl border border-surface-800 bg-surface-950/40 p-4">
          <legend className="flex items-center gap-2 px-1 text-xs font-bold uppercase tracking-wide text-surface-400">
            <Shield className="w-3.5 h-3.5 text-rose-400" />
            Autorización Super Admin
          </legend>
          <div className="space-y-2">
            <label className="text-xs text-surface-400" htmlFor="adminEmail">
              Correo del administrador
            </label>
            <input
              id="adminEmail"
              type="text"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-2.5 text-white text-sm"
              required
              autoComplete="username"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-surface-400" htmlFor="adminPassword">
              Contraseña del administrador
            </label>
            <div className="relative">
              <input
                id="adminPassword"
                type={showAdminPw ? 'text' : 'password'}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-2.5 pr-10 text-white text-sm"
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowAdminPw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-500"
              >
                {showAdminPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </fieldset>

        <fieldset className="space-y-3 rounded-xl border border-surface-800 p-4">
          <legend className="px-1 text-xs font-bold uppercase tracking-wide text-surface-400">
            Nuevo empleado
          </legend>
          <div className="space-y-2">
            <label className="text-xs text-surface-400 flex items-center gap-1" htmlFor="fullName">
              <User className="w-3 h-3" /> Nombre completo
            </label>
            <input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-2.5 text-white text-sm"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-surface-400 flex items-center gap-1" htmlFor="newEmail">
              <Mail className="w-3 h-3" /> Correo
            </label>
            <input
              id="newEmail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-2.5 text-white text-sm"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-surface-400 flex items-center gap-1" htmlFor="newPassword">
              <Lock className="w-3 h-3" /> Contraseña inicial
            </label>
            <div className="relative">
              <input
                id="newPassword"
                type={showNewPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-2.5 pr-10 text-white text-sm font-mono"
                required
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-500"
              >
                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <span className="text-xs text-surface-400">Rol</span>
            <div className="grid grid-cols-2 gap-2">
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRole(r.value)}
                  className={cn(
                    'px-3 py-2 rounded-lg border text-left text-xs font-semibold transition-colors',
                    role === r.value
                      ? 'border-brand-500 bg-brand-500/10 text-brand-300'
                      : 'border-surface-700 text-surface-400 hover:border-surface-600'
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </fieldset>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className={cn('btn-primary w-full flex items-center justify-center gap-2', loading && 'opacity-70')}
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Creando...
            </>
          ) : (
            <>
              <UserPlus className="w-5 h-5" />
              Crear usuario
            </>
          )}
        </button>
      </form>
    </div>
  )
}