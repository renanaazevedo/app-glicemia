import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { obterNomesInsulina } from '../lib/config'
import { atualizarRegistro, criarRegistro, obterRegistro } from '../lib/registros'
import { ROTULO_MOMENTO, ROTULO_REFEICAO } from '../lib/rotulos'
import { validarRegistro, type ErrosRegistro, type FormularioRegistro } from '../lib/validacao'
import type { Momento, NomesInsulina, Refeicao } from '../tipos'

const MOMENTOS = Object.keys(ROTULO_MOMENTO) as Momento[]
const REFEICOES = Object.keys(ROTULO_REFEICAO) as Refeicao[]

function doisDigitos(n: number) {
  return String(n).padStart(2, '0')
}

// Valor de <input type="datetime-local"> na hora local do navegador.
function paraCampoData(d: Date) {
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}T${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`
}

function formularioVazio(): FormularioRegistro {
  return {
    medidoEm: paraCampoData(new Date()),
    glicemia: '', momento: '', refeicao: '', insulinaUnidades: '', insulinaTipo: '',
  }
}

const campo = 'min-h-11 w-full rounded-lg border border-slate-400 px-3 text-base'

function Escolha({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={`min-h-11 flex-1 whitespace-nowrap rounded-lg border px-3 text-base ${
        ativo ? 'border-sky-800 bg-sky-800 font-semibold text-white' : 'border-slate-400 bg-white text-slate-900'
      }`}
    >
      {children}
    </button>
  )
}

function Erro({ texto }: { texto?: string }) {
  return texto ? <p role="alert" className="text-sm text-red-700">{texto}</p> : null
}

function Registrar() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState<FormularioRegistro>(formularioVazio)
  const [nomes, setNomes] = useState<NomesInsulina | null>(null)
  const [erros, setErros] = useState<ErrosRegistro>({})
  const [salvando, setSalvando] = useState(false)
  const [erroCarga, setErroCarga] = useState('')
  const [erroRegistro, setErroRegistro] = useState('')
  const [carregando, setCarregando] = useState(Boolean(id))
  // Em registro novo, enquanto a pessoa não mexe na data, vale a hora atual.
  const dataEditada = useRef(false)

  useEffect(() => {
    if (id) return
    function aoVoltar() {
      if (document.visibilityState !== 'visible' || dataEditada.current) return
      setForm((f) => ({ ...f, medidoEm: paraCampoData(new Date()) }))
    }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => document.removeEventListener('visibilitychange', aoVoltar)
  }, [id])

  useEffect(() => {
    let ativo = true
    obterNomesInsulina()
      .then((n) => ativo && setNomes(n))
      .catch(() => {
        if (!ativo) return
        setNomes({ 1: 'Insulina 1', 2: 'Insulina 2' })
        setErroCarga('Não foi possível carregar os nomes das insulinas.')
      })
    return () => { ativo = false }
  }, [])

  useEffect(() => {
    if (!id) return
    let ativo = true
    obterRegistro(id)
      .then((r) => {
        if (!ativo) return
        if (!r) {
          setErroRegistro('Registro não encontrado.')
        } else {
          setForm({
            medidoEm: paraCampoData(new Date(r.medidoEm)),
            glicemia: r.glicemiaMgdl === null ? '' : String(r.glicemiaMgdl),
            momento: r.momento ?? '',
            refeicao: r.refeicao ?? '',
            insulinaUnidades: r.insulinaUnidades === null ? '' : String(r.insulinaUnidades).replace('.', ','),
            insulinaTipo: r.insulinaTipo === null ? '' : (String(r.insulinaTipo) as '1' | '2'),
          })
        }
        setCarregando(false)
      })
      .catch(() => {
        if (!ativo) return
        setErroRegistro('Não foi possível carregar o registro. Verifique a conexão e tente de novo.')
        setCarregando(false)
      })
    return () => { ativo = false }
  }, [id])

  function mudar(parcial: Partial<FormularioRegistro>) {
    setForm((f) => ({ ...f, ...parcial }))
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const agora = new Date()
    const dados = !id && !dataEditada.current ? { ...form, medidoEm: paraCampoData(agora) } : form
    const r = validarRegistro(dados, agora)
    if (!r.ok) {
      setErros(r.erros)
      return
    }
    setErros({})
    setSalvando(true)
    try {
      if (id) await atualizarRegistro(id, r.registro)
      else await criarRegistro(r.registro)
    } catch {
      setErros({ form: 'Não foi possível salvar. Verifique a conexão e tente de novo.' })
      setSalvando(false)
      return
    }
    navigate('/historico', { state: { aviso: 'Registro salvo.' } })
  }

  if (carregando) return <p role="status">Carregando…</p>

  if (erroRegistro) {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        <p role="alert" className="text-red-700">{erroRegistro}</p>
        <Link to="/historico" className="inline-flex min-h-11 items-center text-sky-800 underline">
          Voltar ao histórico
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} noValidate className="mx-auto flex max-w-lg flex-col gap-5">
      <h1 className="text-2xl font-semibold">{id ? 'Editar registro' : 'Registrar'}</h1>
      {erroCarga && <p role="alert" className="text-red-700">{erroCarga}</p>}

      <div className="flex flex-col gap-1">
        <label htmlFor="medidoEm">Data e hora</label>
        <input
          id="medidoEm" type="datetime-local" value={form.medidoEm}
          onChange={(e) => { dataEditada.current = true; mudar({ medidoEm: e.target.value }) }} className={campo}
        />
        <Erro texto={erros.medidoEm} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="glicemia">Glicemia</label>
        <div className="flex items-center gap-2">
          <input
            id="glicemia" inputMode="numeric" autoComplete="off" value={form.glicemia}
            onChange={(e) => mudar({ glicemia: e.target.value })} className={campo}
          />
          <span aria-hidden="true">mg/dL</span>
        </div>
        <Erro texto={erros.glicemia} />
      </div>

      <fieldset className="flex min-w-0 flex-col gap-1">
        <legend className="mb-1">Momento</legend>
        <div className="flex flex-wrap gap-2">
          {MOMENTOS.map((m) => (
            <Escolha
              key={m} ativo={form.momento === m}
              onClick={() => mudar({ momento: m, refeicao: m === 'outro' ? '' : form.refeicao })}
            >
              {ROTULO_MOMENTO[m]}
            </Escolha>
          ))}
        </div>
        <Erro texto={erros.momento} />
      </fieldset>

      {(form.momento === 'antes' || form.momento === 'depois') && (
        <fieldset className="flex min-w-0 flex-col gap-1">
          <legend className="mb-1">Refeição</legend>
          <div className="flex flex-wrap gap-2">
            {REFEICOES.map((r) => (
              <Escolha key={r} ativo={form.refeicao === r} onClick={() => mudar({ refeicao: r })}>
                {ROTULO_REFEICAO[r]}
              </Escolha>
            ))}
          </div>
          <Erro texto={erros.refeicao} />
        </fieldset>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="dose">Dose</label>
        <div className="flex items-center gap-2">
          <input
            id="dose" inputMode="decimal" autoComplete="off" value={form.insulinaUnidades}
            onChange={(e) => mudar({ insulinaUnidades: e.target.value })} className={campo}
          />
          <span aria-hidden="true">unidades</span>
        </div>
        <Erro texto={erros.insulinaUnidades} />
      </div>

      <fieldset className="flex min-w-0 flex-col gap-1">
        <legend className="mb-1">Tipo de insulina</legend>
        {nomes ? (
          <div className="flex flex-wrap gap-2">
            {([1, 2] as const).map((t) => (
              <Escolha
                key={t} ativo={form.insulinaTipo === String(t)}
                onClick={() => mudar({ insulinaTipo: String(t) as '1' | '2' })}
              >
                {nomes[t]}
              </Escolha>
            ))}
          </div>
        ) : (
          <p>Carregando…</p>
        )}
        <Erro texto={erros.insulinaTipo} />
      </fieldset>

      <Erro texto={erros.form} />
      <button
        type="submit" disabled={salvando}
        className="min-h-11 w-full rounded-lg bg-sky-700 px-4 text-base text-white disabled:opacity-60"
      >
        {id ? 'Salvar alterações' : 'Salvar'}
      </button>
    </form>
  )
}

// Cada registro (ou "novo") ganha uma instância nova do formulário.
export function RegistrarRota() {
  const { id } = useParams()
  return <Registrar key={id ?? 'novo'} />
}
