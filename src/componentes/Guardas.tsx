import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useSessao } from '../lib/sessao'
import SemAcesso from '../paginas/SemAcesso'

export function Autenticado({ children }: { children: ReactNode }) {
  const { carregando, email, papel } = useSessao()
  if (carregando) return <p className="p-4" role="status">Carregando…</p>
  if (!email) return <Navigate to="/entrar" replace />
  if (!papel) return <SemAcesso />
  return <>{children}</>
}

export function SoDono({ children }: { children: ReactNode }) {
  const { papel } = useSessao()
  if (papel !== 'dono') return <Navigate to="/historico" replace />
  return <>{children}</>
}
