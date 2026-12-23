import { useEffect, useRef, useState, type FormEvent } from 'react'
import { convidarResponsavel, listarResponsaveis, revogarResponsavel, type Responsavel } from '../lib/responsaveis'

const botao = 'inline-flex min-h-11 items-center rounded-lg border border-slate-400 bg-white px-4 text-base text-slate-900 disabled:opacity-60'

function dataDoConvite(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function Responsaveis() {
  const [lista, setLista] = useState<Responsavel[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [erroConvite, setErroConvite] = useState('')
  const [removendo, setRemovendo] = useState<string | null>(null)
  const [erroRemover, setErroRemover] = useState(false)
  const ultima = useRef(0)

  async function carregar() {
    const n = ++ultima.current
    setErroCarga(false)
    try {
      const r = await listarResponsaveis()
      if (n !== ultima.current) return
      setLista(r)
    } catch {
      if (n !== ultima.current) return
      setErroCarga(true)
    }
    setCarregando(false)
  }

  useEffect(() => {
    setCarregando(true)
    void carregar()
  }, [tentativa])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviando) return
    const alvo = email.trim()
    setAviso('')
    setErroConvite('')
    setEnviando(true)
    try {
      await convidarResponsavel(alvo)
      setAviso(`Convite enviado para ${alvo}.`)
      setEmail('')
      void carregar()
    } catch (err) {
      setErroConvite(err instanceof Error ? err.message : 'Não foi possível enviar o convite. Tente de novo.')
    } finally {
      setEnviando(false)
    }
  }

  async function remover(alvo: string) {
    if (!window.confirm(`Remover o acesso de ${alvo}?`)) return
    setErroRemover(false)
    setAviso('')
    setRemovendo(alvo)
    try {
      await revogarResponsavel(alvo)
      setLista((l) => l.filter((r) => r.email !== alvo))
    } catch {
      setErroRemover(true)
    } finally {
      setRemovendo(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Responsáveis</h1>
      <p>
        Quem você convidar recebe um e-mail e passa a ver seu histórico e seus gráficos. Essas pessoas não conseguem
        registrar nem alterar nada.
      </p>
      <form onSubmit={enviar} noValidate className="flex flex-col items-start gap-3">
        <label htmlFor="email-responsavel" className="font-medium">E-mail do responsável</label>
        <input
          id="email-responsavel"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-11 w-full rounded-lg border border-slate-400 px-3 text-base"
        />
        <button type="submit" disabled={enviando} className={botao}>
          {enviando ? 'Enviando…' : 'Enviar convite'}
        </button>
      </form>
      {aviso && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-900">{aviso}</p>}
      {erroConvite && <p role="alert" className="text-red-700">{erroConvite}</p>}
      {erroRemover && <p role="alert" className="text-red-700">Não foi possível remover o acesso. Tente de novo.</p>}
      {erroCarga ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-red-700">Não foi possível carregar a lista. Verifique a conexão e tente de novo.</p>
          <button type="button" className={botao} onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</button>
        </div>
      ) : carregando ? (
        <p>Carregando…</p>
      ) : lista.length === 0 ? (
        <p>Ninguém tem acesso ao seu acompanhamento ainda.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {lista.map((r) => (
            <li key={r.email} className="flex flex-col gap-3 rounded-lg border border-slate-300 bg-white p-4">
              <span className="break-all">{r.email}</span>
              <span className="text-slate-700">convidado em {dataDoConvite(r.convidadoEm)}</span>
              <div>
                <button type="button" className={botao} disabled={removendo === r.email} onClick={() => remover(r.email)}>
                  Remover acesso
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
