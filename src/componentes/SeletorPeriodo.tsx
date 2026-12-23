import { deslocarPeriodo, intervaloDoPeriodo, rotuloDoPeriodo, type Escala } from '../lib/periodo'

const ESCALAS: Array<{ valor: Escala; texto: string }> = [
  { valor: 'dia', texto: 'Dia' },
  { valor: 'semana', texto: 'Semana' },
  { valor: 'mes', texto: 'Mês' },
]

const seta = 'min-h-11 min-w-11 shrink-0 rounded-lg border border-slate-400 bg-white text-xl text-slate-900 disabled:opacity-40'

export function SeletorPeriodo(props: {
  escala: Escala
  referencia: Date
  agora: Date
  onMudar(escala: Escala, referencia: Date): void
}) {
  const { escala, referencia, agora, onMudar } = props
  const proximo = deslocarPeriodo(escala, referencia, 1)
  const semProximo = intervaloDoPeriodo(escala, proximo).inicio.getTime() > agora.getTime()

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        {ESCALAS.map((e) => (
          <button
            key={e.valor}
            type="button"
            aria-pressed={escala === e.valor}
            onClick={() => onMudar(e.valor, new Date())}
            className={`min-h-11 flex-1 rounded-lg border px-3 text-base ${
              escala === e.valor
                ? 'border-sky-800 bg-sky-800 font-semibold text-white'
                : 'border-slate-400 bg-white text-slate-900'
            }`}
          >
            {e.texto}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label="Período anterior" className={seta}
          onClick={() => onMudar(escala, deslocarPeriodo(escala, referencia, -1))}>‹</button>
        <span className="min-w-0 text-center font-medium">{rotuloDoPeriodo(escala, referencia)}</span>
        <button type="button" aria-label="Próximo período" className={seta} disabled={semProximo}
          onClick={() => onMudar(escala, proximo)}>›</button>
      </div>
    </div>
  )
}
