import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Papel } from '../tipos'
import { supabase } from './supabase'

interface Sessao {
  carregando: boolean
  email: string | null
  papel: Papel | null
  sair(): Promise<void>
}

const SessaoContext = createContext<Sessao | null>(null)

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<{ carregando: boolean; email: string | null; papel: Papel | null }>({
    carregando: true,
    email: null,
    papel: null,
  })

  useEffect(() => {
    let ativo = true
    const { data } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      const email = sessao?.user.email ?? null
      if (!email) {
        setEstado({ carregando: false, email: null, papel: null })
        return
      }
      // Fora do callback, para não travar o cliente de auth.
      setTimeout(async () => {
        const { data: papel } = await supabase.rpc('meu_papel')
        if (ativo) setEstado({ carregando: false, email, papel: (papel as Papel | null) ?? null })
      }, 0)
    })
    return () => {
      ativo = false
      data.subscription.unsubscribe()
    }
  }, [])

  const sair = async () => {
    await supabase.auth.signOut()
  }

  return <SessaoContext.Provider value={{ ...estado, sair }}>{children}</SessaoContext.Provider>
}

export function useSessao(): Sessao {
  const ctx = useContext(SessaoContext)
  if (!ctx) throw new Error('useSessao fora do SessaoProvider')
  return ctx
}
