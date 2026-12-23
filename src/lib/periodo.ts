import {
  addDays,
  addMonths,
  addWeeks,
  endOfWeek,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { Registro } from '../tipos'

export type Escala = 'dia' | 'semana' | 'mes'

export function intervaloDoPeriodo(escala: Escala, referencia: Date): { inicio: Date; fim: Date } {
  if (escala === 'dia') {
    const inicio = startOfDay(referencia)
    return { inicio, fim: addDays(inicio, 1) }
  }
  if (escala === 'semana') {
    const inicio = startOfWeek(referencia, { weekStartsOn: 0 })
    return { inicio, fim: addDays(inicio, 7) }
  }
  const inicio = startOfMonth(referencia)
  return { inicio, fim: addMonths(inicio, 1) }
}

// Quando a aba volta a ficar visível: se o período aberto era o "atual" e o dia virou,
// passa para o novo "agora"; períodos do passado ficam como estão.
export function referenciaAoVoltar(escala: Escala, referencia: Date, agoraAntigo: Date, agoraNovo: Date): Date {
  const { inicio, fim } = intervaloDoPeriodo(escala, referencia)
  const eraOAtual = agoraAntigo >= inicio && agoraAntigo < fim
  const diaVirou = startOfDay(agoraNovo).getTime() > startOfDay(agoraAntigo).getTime()
  return eraOAtual && diaVirou ? agoraNovo : referencia
}

export function deslocarPeriodo(escala: Escala, referencia: Date, passos: number): Date {
  if (escala === 'dia') return addDays(referencia, passos)
  if (escala === 'semana') return addWeeks(referencia, passos)
  return addMonths(referencia, passos)
}

export function rotuloDoPeriodo(escala: Escala, referencia: Date): string {
  if (escala === 'dia') return format(referencia, 'dd/MM/yyyy', { locale: ptBR })
  if (escala === 'semana') {
    const inicio = startOfWeek(referencia, { weekStartsOn: 0 })
    const fim = endOfWeek(referencia, { weekStartsOn: 0 })
    return `${format(inicio, 'dd/MM', { locale: ptBR })} a ${format(fim, 'dd/MM/yyyy', { locale: ptBR })}`
  }
  return format(referencia, "MMMM 'de' yyyy", { locale: ptBR })
}

export function somarInsulinaPorDia(
  registros: Registro[],
): Array<{ dia: string; tipo1: number; tipo2: number }> {
  const porDia = new Map<string, { tipo1: number; tipo2: number }>()
  for (const r of registros) {
    if (r.insulinaUnidades == null || r.insulinaTipo == null) continue
    const dia = format(new Date(r.medidoEm), 'yyyy-MM-dd')
    const acc = porDia.get(dia) ?? { tipo1: 0, tipo2: 0 }
    if (r.insulinaTipo === 1) acc.tipo1 += r.insulinaUnidades
    else acc.tipo2 += r.insulinaUnidades
    porDia.set(dia, acc)
  }
  const arred = (x: number) => Math.round(x * 10) / 10
  return [...porDia.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([dia, v]) => ({ dia, tipo1: arred(v.tipo1), tipo2: arred(v.tipo2) }))
}
