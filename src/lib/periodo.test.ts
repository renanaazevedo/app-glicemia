import { describe, expect, it } from 'vitest'
import type { Registro } from '../tipos'
import {
  deslocarPeriodo,
  intervaloDoPeriodo,
  rotuloDoPeriodo,
  somarInsulinaPorDia,
} from './periodo'

const ref = new Date('2026-12-23T15:00:00-03:00')

function reg(medidoEm: string, unidades: number | null, tipo: 1 | 2 | null): Registro {
  return {
    id: medidoEm + String(unidades) + String(tipo),
    medidoEm,
    glicemiaMgdl: null,
    momento: null,
    refeicao: null,
    insulinaUnidades: unidades,
    insulinaTipo: tipo,
  }
}

describe('intervaloDoPeriodo', () => {
  it('dia', () => {
    const { inicio, fim } = intervaloDoPeriodo('dia', ref)
    expect(inicio).toEqual(new Date('2026-12-23T00:00:00-03:00'))
    expect(fim).toEqual(new Date('2026-12-24T00:00:00-03:00'))
  })
  it('semana começa no domingo', () => {
    const { inicio, fim } = intervaloDoPeriodo('semana', ref)
    expect(inicio).toEqual(new Date('2026-12-20T00:00:00-03:00'))
    expect(fim).toEqual(new Date('2026-12-27T00:00:00-03:00'))
  })
  it('mes', () => {
    const { inicio, fim } = intervaloDoPeriodo('mes', ref)
    expect(inicio).toEqual(new Date('2026-12-01T00:00:00-03:00'))
    expect(fim).toEqual(new Date('2027-01-01T00:00:00-03:00'))
  })
})

describe('deslocarPeriodo', () => {
  it('mês anterior cai em novembro de 2026', () => {
    const d = deslocarPeriodo('mes', ref, -1)
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(10)
  })
  it('semana seguinte cai em 30/12/2026', () => {
    const d = deslocarPeriodo('semana', ref, 1)
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 30])
  })
  it('dia', () => {
    expect(deslocarPeriodo('dia', ref, 1).getDate()).toBe(24)
  })
})

describe('rotuloDoPeriodo', () => {
  it('dia', () => expect(rotuloDoPeriodo('dia', ref)).toBe('23/12/2026'))
  it('semana', () => expect(rotuloDoPeriodo('semana', ref)).toBe('20/12 a 26/12/2026'))
  it('mes', () => expect(rotuloDoPeriodo('mes', ref)).toBe('dezembro de 2026'))
})

describe('somarInsulinaPorDia', () => {
  it('usa o dia local (meia-noite UTC não vira outro dia)', () => {
    expect(somarInsulinaPorDia([reg('2026-12-22T02:30:00Z', 10, 1)])).toEqual([
      { dia: '2026-12-21', tipo1: 10, tipo2: 0 },
    ])
  })
  it('soma por tipo no mesmo dia e ignora registros sem dose', () => {
    const r = [
      reg('2026-12-21T12:00:00Z', 4, 1),
      reg('2026-12-21T15:00:00Z', 1.5, 1),
      reg('2026-12-21T18:00:00Z', 20, 2),
      reg('2026-12-21T19:00:00Z', null, null),
    ]
    expect(somarInsulinaPorDia(r)).toEqual([{ dia: '2026-12-21', tipo1: 5.5, tipo2: 20 }])
  })
  it('ordena os dias de forma crescente', () => {
    const r = [reg('2026-12-22T15:00:00Z', 1, 2), reg('2026-12-20T15:00:00Z', 2, 1)]
    expect(somarInsulinaPorDia(r).map((x) => x.dia)).toEqual(['2026-12-20', '2026-12-22'])
  })
})
