import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { SeletorPeriodo } from '../componentes/SeletorPeriodo'
import { obterNomesInsulina } from '../lib/config'
import { useAoVoltarParaAba } from '../lib/aoVoltarParaAba'
import { intervaloDoPeriodo, referenciaAoVoltar, type Escala } from '../lib/periodo'
import { apagarRegistro, listarRegistros } from '../lib/registros'
import { ROTULO_MOMENTO, ROTULO_REFEICAO } from '../lib/rotulos'
import { useSessao } from '../lib/sessao'
import type { NomesInsulina, Registro } from '../tipos'

const NOMES_PADRAO: NomesInsulina = { 1: 'Insulina 1', 2: 'Insulina 2' }

const numero = (n: number) => n.toLocaleString('pt-BR')

function textoDoRegistro(r: Registro, nomes: NomesInsulina): string {
  const d = new Date(r.medidoEm)
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
  const partes = [hora]
  if (r.glicemiaMgdl != null) partes.push(`${numero(r.glicemiaMgdl)} mg/dL`)
  if (r.momento) partes.push(ROTULO_MOMENTO[r.momento])
  if (r.refeicao) partes.push(ROTULO_REFEICAO[r.refeicao])
  if (r.insulinaUnidades != null) {
    const nome = r.insulinaTipo ? nomes[r.insulinaTipo] : ''
    partes.push(`${numero(r.insulinaUnidades)} u${nome ? ` ${nome}` : ''}`)
  }
  return partes.join(' · ')
}

function chaveDoDia(d: Date) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

function cabecalhoDoDia(d: Date) {
  const semana = d.toLocaleDateString('pt-BR', { weekday: 'short' })
  const dia = String(d.getDate()).padStart(2, '0')
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  return `${semana}, ${dia}/${mes}`
}

const botao = 'inline-flex min-h-11 items-center rounded-lg border border-slate-400 bg-white px-4 text-base text-slate-900'

export default function Historico() {
  const { papel } = useSessao()
  const { state, pathname } = useLocation()
  const navigate = useNavigate()
  // O aviso vem da navegação; guardamos e limpamos o estado para não reaparecer ao recarregar.
  const [aviso] = useState(() => (state as { aviso?: string } | null)?.aviso)
  useEffect(() => {
    if (aviso) navigate(pathname, { replace: true, state: null })
  }, [aviso, navigate, pathname])
  const [escala, setEscala] = useState<Escala>('dia')
  const [referencia, setReferencia] = useState(() => new Date())
  const [agora, setAgora] = useState(() => new Date())
  const [registros, setRegistros] = useState<Registro[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [erroApagar, setErroApagar] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [nomes, setNomes] = useState<NomesInsulina>(NOMES_PADRAO)
  const ultima = useRef(0)

  useAoVoltarParaAba(() => {
    const novo = new Date()
    setReferencia((r) => referenciaAoVoltar(escala, r, agora, novo))
    setAgora(novo)
    setTentativa((t) => t + 1)
  })

  useEffect(() => {
    let ativo = true
    obterNomesInsulina().then((n) => ativo && setNomes(n)).catch(() => {})
    return () => { ativo = false }
  }, [])

  useEffect(() => {
    const numeroDaCarga = ++ultima.current
    const { inicio, fim } = intervaloDoPeriodo(escala, referencia)
    setCarregando(true)
    setErro(false)
    setErroApagar(false)
    listarRegistros(inicio, fim)
      .then((r) => {
        if (numeroDaCarga !== ultima.current) return
        setRegistros(r)
        setCarregando(false)
      })
      .catch(() => {
        if (numeroDaCarga !== ultima.current) return
        setErro(true)
        setCarregando(false)
      })
  }, [escala, referencia, tentativa])

  async function apagar(id: string) {
    if (!window.confirm('Apagar este registro?')) return
    setErroApagar(false)
    try {
      await apagarRegistro(id)
      setRegistros((rs) => rs.filter((r) => r.id !== id))
    } catch {
      setErroApagar(true)
    }
  }

  const recentes = [...registros].sort((a, b) => new Date(b.medidoEm).getTime() - new Date(a.medidoEm).getTime())
  const grupos: Array<{ chave: string; dia: Date; itens: Registro[] }> = []
  for (const r of recentes) {
    const dia = new Date(r.medidoEm)
    const chave = chaveDoDia(dia)
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.chave === chave) ultimo.itens.push(r)
    else grupos.push({ chave, dia, itens: [r] })
  }

  const item = (r: Registro) => (
    <li key={r.id} className="flex flex-col gap-3 rounded-lg border border-slate-300 bg-white p-4">
      <span className="break-words">{textoDoRegistro(r, nomes)}</span>
      {papel === 'dono' && (
        <div className="flex gap-2">
          <Link to={`/registrar/${r.id}`} className={botao}>Editar</Link>
          <button type="button" className={botao} onClick={() => apagar(r.id)}>Apagar</button>
        </div>
      )}
    </li>
  )

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Histórico</h1>
      {aviso && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-900">{aviso}</p>}
      <SeletorPeriodo
        escala={escala}
        referencia={referencia}
        agora={agora}
        onMudar={(e, r) => { setEscala(e); setReferencia(r); setAgora(new Date()) }}
      />
      {erroApagar && <p role="alert" className="text-red-700">Não foi possível apagar. Tente de novo.</p>}
      {erro ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-red-700">Não foi possível carregar o histórico. Verifique a conexão e tente de novo.</p>
          <button type="button" className={botao} onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</button>
        </div>
      ) : carregando ? (
        <p>Carregando…</p>
      ) : recentes.length === 0 ? (
        <p>Nenhum registro neste período.</p>
      ) : escala === 'dia' ? (
        <ul className="flex flex-col gap-3">{recentes.map(item)}</ul>
      ) : (
        grupos.map((g) => (
          <section key={g.chave} className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">{cabecalhoDoDia(g.dia)}</h2>
            <ul className="flex flex-col gap-3">{g.itens.map(item)}</ul>
          </section>
        ))
      )}
    </div>
  )
}
