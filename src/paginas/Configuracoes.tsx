import { useEffect, useState, type FormEvent } from 'react'
import { obterNomesInsulina, salvarNomesInsulina } from '../lib/config'

const botao = 'inline-flex min-h-11 items-center rounded-lg border border-slate-400 bg-white px-4 text-base text-slate-900 disabled:opacity-60'
const campo = 'min-h-11 w-full rounded-lg border border-slate-400 px-3 text-base'

export default function Configuracoes() {
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [nome1, setNome1] = useState('')
  const [nome2, setNome2] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [salvo, setSalvo] = useState(false)

  useEffect(() => {
    let ativo = true
    setCarregando(true)
    setErroCarga(false)
    obterNomesInsulina()
      .then((n) => {
        if (!ativo) return
        setNome1(n[1])
        setNome2(n[2])
        setCarregando(false)
      })
      .catch(() => {
        if (!ativo) return
        setErroCarga(true)
        setCarregando(false)
      })
    return () => { ativo = false }
  }, [tentativa])

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (salvando) return
    setSalvo(false)
    setErro('')
    const a = nome1.trim()
    const b = nome2.trim()
    if (!a || !b) return setErro('Dê um nome para cada tipo de insulina.')
    if (a.length > 40 || b.length > 40) return setErro('Use no máximo 40 caracteres.')
    setSalvando(true)
    try {
      await salvarNomesInsulina({ 1: a, 2: b })
      setNome1(a)
      setNome2(b)
      setSalvo(true)
    } catch {
      setErro('Não foi possível salvar. Verifique a conexão e tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Ajustes</h1>
      {erroCarga ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-red-700">Não foi possível carregar os ajustes. Verifique a conexão e tente de novo.</p>
          <button type="button" className={botao} onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</button>
        </div>
      ) : carregando ? (
        <p>Carregando…</p>
      ) : (
        <form onSubmit={salvar} className="flex flex-col items-start gap-3">
          <label htmlFor="nome-1" className="font-medium">Nome da insulina 1</label>
          <input id="nome-1" value={nome1} onChange={(e) => setNome1(e.target.value)} className={campo} />
          <label htmlFor="nome-2" className="font-medium">Nome da insulina 2</label>
          <input id="nome-2" value={nome2} onChange={(e) => setNome2(e.target.value)} className={campo} />
          {erro && <p role="alert" className="text-red-700">{erro}</p>}
          {salvo && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-900">Ajustes salvos.</p>}
          <button type="submit" disabled={salvando} className={botao}>Salvar</button>
        </form>
      )}
    </div>
  )
}
