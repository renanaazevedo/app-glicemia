import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useSessao } from '../lib/sessao'
import { supabase } from '../lib/supabase'

type Estado =
  | { tipo: 'ocioso' }
  | { tipo: 'enviando' }
  | { tipo: 'enviado' }
  | { tipo: 'erro'; mensagem: string }

const campo = 'min-h-11 w-full rounded-lg border border-slate-400 px-3 text-base'
const botaoPrincipal = 'min-h-11 rounded-lg bg-sky-700 px-4 text-base text-white disabled:opacity-60'
const botaoTexto = 'inline-flex min-h-11 items-center text-base text-sky-800 underline'

const SEM_CONEXAO_ENTRAR = 'Não foi possível entrar. Verifique a conexão e tente de novo.'
const SEM_CONEXAO_LINK = 'Não foi possível enviar o link. Verifique a conexão e tente de novo.'

function mensagemDeErroAoEntrar(error: { code?: string; status?: number }): string {
  if (error.code === 'invalid_credentials') return 'E-mail ou senha incorretos.'
  if (error.code === 'email_not_confirmed') {
    return 'Este e-mail ainda não foi confirmado. Abra o link do e-mail de convite ou peça um novo convite.'
  }
  if (error.status === 429 || error.code === 'over_request_rate_limit') {
    return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
  }
  return SEM_CONEXAO_ENTRAR
}

export default function Entrar() {
  const { carregando, email: emailDaSessao } = useSessao()
  const [modo, setModo] = useState<'entrar' | 'recuperar'>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [estado, setEstado] = useState<Estado>({ tipo: 'ocioso' })

  if (!carregando && emailDaSessao) return <Navigate to="/" replace />

  function trocarModo(novo: 'entrar' | 'recuperar') {
    setModo(novo)
    setSenha('')
    setEstado({ tipo: 'ocioso' })
  }

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setEstado({ tipo: 'enviando' })
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
      if (!error) return // a sessão muda e esta tela redireciona sozinha
      setEstado({ tipo: 'erro', mensagem: mensagemDeErroAoEntrar(error) })
    } catch {
      setEstado({ tipo: 'erro', mensagem: SEM_CONEXAO_ENTRAR })
    }
  }

  async function pedirLink(e: FormEvent) {
    e.preventDefault()
    setEstado({ tipo: 'enviando' })
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/criar-senha`,
      })
      if (!error) return setEstado({ tipo: 'enviado' })
      setEstado({
        tipo: 'erro',
        mensagem:
          error.status === 429 || error.code === 'over_email_send_rate_limit'
            ? 'Aguarde alguns minutos antes de pedir outro link.'
            : SEM_CONEXAO_LINK,
      })
    } catch {
      setEstado({ tipo: 'erro', mensagem: SEM_CONEXAO_LINK })
    }
  }

  const enviando = estado.tipo === 'enviando'
  const campoEmail = (
    <label className="flex flex-col gap-1 text-base">
      E-mail
      <input
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className={campo}
      />
    </label>
  )

  return (
    <main className="mx-auto max-w-sm px-4 py-10">
      {modo === 'entrar' ? (
        <>
          <h1 className="mb-6 text-2xl font-semibold">Entrar</h1>
          <form onSubmit={entrar} className="flex flex-col gap-4">
            {campoEmail}
            <label className="flex flex-col gap-1 text-base">
              Senha
              <input
                type="password"
                required
                autoComplete="current-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                className={campo}
              />
            </label>
            <button type="submit" disabled={enviando} className={botaoPrincipal}>
              Entrar
            </button>
          </form>
          <button type="button" onClick={() => trocarModo('recuperar')} className={`${botaoTexto} mt-2`}>
            Esqueci minha senha
          </button>
          <p className="mt-4 text-sm text-slate-600">
            Primeiro acesso? Abra o link do e-mail de convite para criar sua senha. Se ele se perdeu, use
            "Esqueci minha senha".
          </p>
        </>
      ) : (
        <>
          <h1 className="mb-2 text-2xl font-semibold">Criar nova senha</h1>
          <p className="mb-6 text-base text-slate-700">
            Informe seu e-mail. Vamos enviar um link para você criar uma nova senha.
          </p>
          <form onSubmit={pedirLink} className="flex flex-col gap-4">
            {campoEmail}
            <button type="submit" disabled={enviando} className={botaoPrincipal}>
              Enviar link
            </button>
          </form>
          <button type="button" onClick={() => trocarModo('entrar')} className={`${botaoTexto} mt-2`}>
            Voltar para entrar
          </button>
          {estado.tipo === 'enviado' && (
            <p role="status" className="mt-4">
              Se este e-mail tiver acesso, enviamos um link para criar uma nova senha.
            </p>
          )}
        </>
      )}
      {estado.tipo === 'erro' && (
        <p role="alert" className="mt-4 text-red-700">
          {estado.mensagem}
        </p>
      )}
    </main>
  )
}
