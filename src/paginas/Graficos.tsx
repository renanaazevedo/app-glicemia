import { useEffect, useRef, useState } from 'react'
import { GraficoGlicemia } from '../componentes/GraficoGlicemia'
import { GraficoInsulina } from '../componentes/GraficoInsulina'
import { SeletorPeriodo } from '../componentes/SeletorPeriodo'
import { obterNomesInsulina } from '../lib/config'
import { useAoVoltarParaAba } from '../lib/aoVoltarParaAba'
import { intervaloDoPeriodo, referenciaAoVoltar, somarInsulinaPorDia, type Escala } from '../lib/periodo'
import { listarRegistros } from '../lib/registros'
import type { NomesInsulina, Registro } from '../tipos'

const NOMES_PADRAO: NomesInsulina = { 1: 'Insulina 1', 2: 'Insulina 2' }
const botao = 'inline-flex min-h-11 items-center rounded-lg border border-slate-400 bg-white px-4 text-base text-slate-900'

export default function Graficos() {
  const [escala, setEscala] = useState<Escala>('dia')
  const [referencia, setReferencia] = useState(() => new Date())
  const [agora, setAgora] = useState(() => new Date())
  const [registros, setRegistros] = useState<Registro[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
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

  const { inicio, fim } = intervaloDoPeriodo(escala, referencia)
  const comGlicemia = registros.filter((r) => r.glicemiaMgdl != null)
  const dias = somarInsulinaPorDia(registros)

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Gráficos</h1>
      <SeletorPeriodo
        escala={escala}
        referencia={referencia}
        agora={agora}
        onMudar={(e, r) => { setEscala(e); setReferencia(r); setAgora(new Date()) }}
      />
      {erro ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-red-700">Não foi possível carregar os gráficos. Verifique a conexão e tente de novo.</p>
          <button type="button" className={botao} onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</button>
        </div>
      ) : carregando ? (
        <p>Carregando…</p>
      ) : registros.length === 0 ? (
        <p>Nenhum registro neste período.</p>
      ) : (
        <>
          <section className="flex min-w-0 flex-col gap-2">
            <h2 className="text-lg font-semibold">Glicemia</h2>
            <GraficoGlicemia registros={comGlicemia} inicio={inicio} fim={fim} />
          </section>
          <section className="flex min-w-0 flex-col gap-2">
            <h2 className="text-lg font-semibold">Insulina por dia</h2>
            <GraficoInsulina dias={dias} nomes={nomes} />
          </section>
        </>
      )}
    </div>
  )
}
