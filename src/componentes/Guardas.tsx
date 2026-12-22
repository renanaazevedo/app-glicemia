import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useSessao } from '../lib/sessao'
import SemAcesso from '../paginas/SemAcesso'

export function Autenticado({ children }: { children: ReactNode }) {
  const { carregando, email, papel, erro, tentarDeNovo } = useSessao()
  if (carregando) return <p className="p-4" role="status">Carregando…</p>
  if (!email) return <Navigate to="/entrar" replace />
  if (erro)
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 text-center">
        <p role="alert" className="mb-6 text-base">
          Não foi possível verificar seu acesso. Verifique a conexão e tente de novo.
        </p>
        <button type="button" onClick={tentarDeNovo} className="min-h-11 rounded-lg bg-sky-700 px-6 text-base text-white">
          Tentar de novo
        </button>
      </main>
    )
  if (!papel) return <SemAcesso />
  return <>{children}</>
}

export function SoDono({ children }: { children: ReactNode }) {
  const { papel } = useSessao()
  if (papel !== 'dono') return <Navigate to="/historico" replace />
  return <>{children}</>
}
