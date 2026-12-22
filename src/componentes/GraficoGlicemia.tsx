import { addDays, addHours, format } from 'date-fns'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ROTULO_MOMENTO } from '../lib/rotulos'
import type { Registro } from '../tipos'

const COR = '#257de0'
const TEXTO = '#666666'
const GRADE = '#e5e5e5'

const numero = (n: number) => n.toLocaleString('pt-BR')
const hora = (ms: number) => format(new Date(ms), 'HH:mm')
const dataCurta = (ms: number) => format(new Date(ms), 'dd/MM')

interface Ponto {
  t: number
  v: number
  momento: Registro['momento']
}

function marcas(inicio: Date, fim: Date): number[] {
  const dias = Math.round((fim.getTime() - inicio.getTime()) / 86_400_000)
  const res: number[] = []
  if (dias <= 1) {
    for (let h = 0; h <= 24; h += 6) res.push(addHours(inicio, h).getTime())
  } else {
    const passo = dias <= 7 ? 1 : 5
    for (let d = 0; d < dias; d += passo) res.push(addDays(inicio, d).getTime())
  }
  return res
}

function Dica({ active, payload }: { active?: boolean; payload?: Array<{ payload: Ponto }> }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow">
      <div>{dataCurta(p.t)} às {hora(p.t)}</div>
      <div className="font-semibold">{numero(p.v)} mg/dL</div>
      {p.momento && <div>{ROTULO_MOMENTO[p.momento]}</div>}
    </div>
  )
}

export function GraficoGlicemia({ registros, inicio, fim }: { registros: Registro[]; inicio: Date; fim: Date }) {
  const dados: Ponto[] = registros
    .filter((r) => r.glicemiaMgdl != null)
    .map((r) => ({ t: new Date(r.medidoEm).getTime(), v: r.glicemiaMgdl as number, momento: r.momento }))
    .sort((a, b) => a.t - b.t)
  const umDia = fim.getTime() - inicio.getTime() <= 86_400_000 + 3_600_000
  const rotulo = umDia ? hora : dataCurta

  return (
    <div role="img" aria-label="Gráfico de glicemia no período" className="h-60 w-full">
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={dados} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid stroke={GRADE} vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={[inicio.getTime(), fim.getTime()]}
            ticks={marcas(inicio, fim)}
            tickFormatter={rotulo}
            tick={{ fill: TEXTO, fontSize: 12 }}
            stroke={GRADE}
          />
          <YAxis
            width={44}
            domain={['auto', 'auto']}
            tickFormatter={numero}
            tick={{ fill: TEXTO, fontSize: 12 }}
            stroke={GRADE}
            unit=""
            label={{ value: 'mg/dL', angle: -90, position: 'insideLeft', fill: TEXTO, fontSize: 12, dx: 8 }}
          />
          <Tooltip content={<Dica />} />
          <Line
            type="linear"
            dataKey="v"
            stroke={COR}
            strokeWidth={2}
            dot={{ r: 4, fill: COR, stroke: '#ffffff', strokeWidth: 2 }}
            activeDot={{ r: 6, fill: COR, stroke: '#ffffff', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
