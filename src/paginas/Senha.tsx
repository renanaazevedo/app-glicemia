import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { CampoSenha } from '../componentes/CampoSenha'
import { useSessao } from '../lib/sessao'
import { linkValePara } from '../lib/linkDeEntrada'
import { linkDeEntrada, supabase } from '../lib/supabase'
import { TAMANHO_MINIMO_SENHA, validarSenha } from '../lib/validacao'

type Estado =
  | { tipo: 'ocioso' }
  | { tipo: 'salvando' }
  | { tipo: 'salvo' }
  | { tipo: 'erro'; mensagem: string }

const FALHA = 'Não foi possível salvar a senha. Verifique a conexão e tente de novo.'
const SESSAO_ENCERRADA = 'Sua sessão terminou. Entre de novo ou use "Esqueci minha senha" na tela de entrada.'

function mensagemDeErro(error: { code?: string; name?: string; status?: number }): string {
  if (error.code === 'same_password') return 'Essa já é a sua senha atual. Escolha outra.'
  if (error.code === 'weak_password') return `A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`
  if (error.name === 'AuthSessionMissingError' || error.code === 'session_not_found' || error.code === 'session_expired') {
    return SESSAO_ENCERRADA
  }
  if (error.status === 429) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
  return FALHA
}

/**
 * criar: aberta pelo link do convite ou de "Esqueci minha senha" (fora do menu).
 *   Só mostra o formulário se esta abertura do app veio de um link válido: assim um
 *   link vencido aberto num aparelho onde outra pessoa está logada não troca a senha dela.
 * trocar: dentro do app, para quem já entrou.
 */
export default function Senha({ modo }: { modo: 'criar' | 'trocar' }) {
  const { carregando, email } = useSessao()
  const navigate = useNavigate()
  const [senha, setSenha] = useState('')
  const [repetida, setRepetida] = useState('')
  const [estado, setEstado] = useState<Estado>({ tipo: 'ocioso' })

  const Moldura = modo === 'criar' ? 'main' : 'section'
  const classeMoldura = modo === 'criar' ? 'mx-auto max-w-sm px-4 py-10' : 'max-w-sm'
  const titulo = modo === 'criar' ? 'Criar sua senha' : 'Trocar senha'

  if (carregando) return <p className="p-4" role="status">Carregando…</p>

  if (modo === 'criar' && linkDeEntrada === null && email) return <Navigate to="/senha" replace />
  const linkInvalido = modo === 'criar' ? !linkValePara(linkDeEntrada, email) : !email

  if (linkInvalido) {
    return (
      <Moldura className={classeMoldura}>
        <h1 className="mb-4 text-2xl font-semibold">{titulo}</h1>
        <p role="alert" className="mb-6 text-base">
          Este link não vale mais. Na tela de entrada, use "Esqueci minha senha" para receber outro.
        </p>
        <Link to="/entrar" className="inline-flex min-h-11 items-center rounded-lg bg-sky-700 px-6 text-base text-white">
          Ir para a entrada
        </Link>
      </Moldura>
    )
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const problema = validarSenha(senha, repetida)
    if (problema) return setEstado({ tipo: 'erro', mensagem: problema })
    setEstado({ tipo: 'salvando' })
    try {
      const { error } = await supabase.auth.updateUser({ password: senha })
      if (error) return setEstado({ tipo: 'erro', mensagem: mensagemDeErro(error) })
      if (modo === 'criar') return navigate('/', { replace: true })
      setSenha('')
      setRepetida('')
      setEstado({ tipo: 'salvo' })
    } catch {
      setEstado({ tipo: 'erro', mensagem: FALHA })
    }
  }

  return (
    <Moldura className={classeMoldura}>
      <h1 className="mb-2 text-2xl font-semibold">{titulo}</h1>
      <p className="mb-6 text-base text-slate-700">
        Conta: <span className="font-semibold">{email}</span>
      </p>
      <form onSubmit={salvar} noValidate className="flex flex-col gap-4">
        {/* Ajuda o gerenciador de senhas do navegador a guardar a senha na conta certa. */}
        <input type="email" name="username" autoComplete="username" value={email ?? ''} readOnly hidden />
        <CampoSenha
          rotulo="Nova senha"
          valor={senha}
          aoMudar={setSenha}
          autoComplete="new-password"
          dica={`Pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`}
        />
        <CampoSenha rotulo="Repita a nova senha" valor={repetida} aoMudar={setRepetida} autoComplete="new-password" />
        <button
          type="submit"
          disabled={estado.tipo === 'salvando'}
          className="min-h-11 rounded-lg bg-sky-700 px-4 text-base text-white disabled:opacity-60"
        >
          Salvar senha
        </button>
      </form>
      {estado.tipo === 'salvo' && <p role="status" className="mt-4">Senha alterada.</p>}
      {estado.tipo === 'erro' && (
        <p role="alert" className="mt-4 text-red-700">
          {estado.mensagem}
        </p>
      )}
    </Moldura>
  )
}
