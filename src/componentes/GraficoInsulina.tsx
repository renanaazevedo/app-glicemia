import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { somarInsulinaPorDia } from '../lib/periodo'
import type { NomesInsulina } from '../tipos'

const COR_1 = '#257de0'
const COR_2 = '#f47230'
const TEXTO = '#666666'
const GRADE = '#e5e5e5'

const numero = (n: number) => n.toLocaleString('pt-BR')
const diaMes = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`

type Dias = ReturnType<typeof somarInsulinaPorDia>

function Dica({
  active, payload, label,
}: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow">
      <div>{diaMes(String(label))}</div>
      {payload.map((p) => (
        <div key={p.name}>
          <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: p.color }} />
          {p.name}: <span className="font-semibold">{numero(p.value)} u</span>
        </div>
      ))}
    </div>
  )
}

export function GraficoInsulina({ dias, nomes }: { dias: Dias; nomes: NomesInsulina }) {
  return (
    <div role="img" aria-label="Gráfico de insulina por dia" className="h-60 w-full">
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={dias} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid stroke={GRADE} vertical={false} />
          <XAxis
            dataKey="dia"
            tickFormatter={diaMes}
            tick={{ fill: TEXTO, fontSize: 12 }}
            stroke={GRADE}
            minTickGap={12}
          />
          <YAxis
            width={44}
            tickFormatter={numero}
            tick={{ fill: TEXTO, fontSize: 12 }}
            stroke={GRADE}
            label={{ value: 'unidades', angle: -90, position: 'insideLeft', fill: TEXTO, fontSize: 12, dx: 8 }}
          />
          <Tooltip content={<Dica />} cursor={{ fill: '#00000010' }} />
          <Legend wrapperStyle={{ fontSize: 14 }} />
          <Bar dataKey="tipo1" name={nomes[1]} stackId="u" fill={COR_1} stroke="#ffffff" strokeWidth={1} isAnimationActive={false} />
          <Bar dataKey="tipo2" name={nomes[2]} stackId="u" fill={COR_2} stroke="#ffffff" strokeWidth={1} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
