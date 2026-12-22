import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Papel } from '../tipos'
import { supabase } from './supabase'

interface Sessao {
  carregando: boolean
  email: string | null
  papel: Papel | null
  erro: boolean
  tentarDeNovo(): void
  sair(): Promise<void>
}

interface Estado {
  carregando: boolean
  email: string | null
  papel: Papel | null
  erro: boolean
}

const SessaoContext = createContext<Sessao | null>(null)

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ carregando: true, email: null, papel: null, erro: false })
  const token = useRef(0)
  const emailAtual = useRef<string | null>(null)

  const verificar = useCallback((email: string) => {
    const meu = ++token.current
    emailAtual.current = email
    setEstado({ carregando: true, email, papel: null, erro: false })
    // Fora do callback de auth, para não travar o cliente.
    setTimeout(async () => {
      let novo: Estado
      try {
        const { data, error } = await supabase.rpc('meu_papel')
        novo = error
          ? { carregando: false, email, papel: null, erro: true }
          : { carregando: false, email, papel: (data as Papel | null) ?? null, erro: false }
      } catch {
        novo = { carregando: false, email, papel: null, erro: true }
      }
      if (token.current === meu) setEstado(novo)
    }, 0)
  }, [])

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      const email = sessao?.user.email ?? null
      if (!email) {
        token.current++
        emailAtual.current = null
        setEstado({ carregando: false, email: null, papel: null, erro: false })
      } else if (email !== emailAtual.current) {
        verificar(email)
      }
    })
    return () => {
      token.current++
      data.subscription.unsubscribe()
    }
  }, [verificar])

  const tentarDeNovo = useCallback(() => {
    if (emailAtual.current) verificar(emailAtual.current)
  }, [verificar])

  const sair = async () => {
    await supabase.auth.signOut()
  }

  return <SessaoContext.Provider value={{ ...estado, tentarDeNovo, sair }}>{children}</SessaoContext.Provider>
}

export function useSessao(): Sessao {
  const ctx = useContext(SessaoContext)
  if (!ctx) throw new Error('useSessao fora do SessaoProvider')
  return ctx
}
