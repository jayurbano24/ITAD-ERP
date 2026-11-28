'use client'

import { ThemeProvider as ContextProvider } from '@/lib/contexts/ThemeContext'
import { ToastProvider } from '@/context/ToastContext'

export default function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ContextProvider>
      <ToastProvider>{children}</ToastProvider>
    </ContextProvider>
  )
}