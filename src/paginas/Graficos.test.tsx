import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { obterNomesInsulina } from '../lib/config'
import { intervaloDoPeriodo, somarInsulinaPorDia } from '../lib/periodo'
import { listarRegistros } from '../lib/registros'
import type { Registro } from '../tipos'
import Graficos from './Graficos'

vi.mock('../lib/registros', () => ({ listarRegistros: vi.fn() }))
vi.mock('../lib/config', () => ({ obterNomesInsulina: vi.fn() }))
vi.mock('../componentes/GraficoGlicemia', () => ({
  GraficoGlicemia: (p: { registros: Registro[]; inicio: Date; fim: Date }) => (
    <div data-testid="glicemia">
      {JSON.stringify({ ids: p.registros.map((r) => r.id), inicio: p.inicio.getTime(), fim: p.fim.getTime() })}
    </div>
  ),
}))
vi.mock('../componentes/GraficoInsulina', () => ({
  GraficoInsulina: (p: { dias: unknown; nomes: unknown }) => (
    <div data-testid="insulina">{JSON.stringify({ dias: p.dias, nomes: p.nomes })}</div>
  ),
}))

const AGORA = new Date('2026-12-21T10:00:00-03:00')
const completo: Registro = {
  id: 'a', medidoEm: '2026-12-21T08:15:00-03:00', glicemiaMgdl: 112, momento: 'antes',
  refeicao: 'cafe', insulinaUnidades: 1.5, insulinaTipo: 1,
}
const soInsulina: Registro = {
  id: 'b', medidoEm: '2026-12-21T09:00:00-03:00', glicemiaMgdl: null, momento: null,
  refeicao: null, insulinaUnidades: 2, insulinaTipo: 2,
}

function montar() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<Graficos />)
  return user
}

describe('Graficos', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(AGORA)
    vi.mocked(obterNomesInsulina).mockResolvedValue({ 1: 'Rápida', 2: 'Lenta' })
    vi.mocked(listarRegistros).mockReset().mockResolvedValue([completo, soInsulina])
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('passa aos gráficos só glicemias e a soma de insulina por dia', async () => {
    montar()
    const g = await screen.findByTestId('glicemia')
    const { inicio, fim } = intervaloDoPeriodo('dia', AGORA)
    expect(JSON.parse(g.textContent!)).toEqual({ ids: ['a'], inicio: inicio.getTime(), fim: fim.getTime() })
    await waitFor(() =>
      expect(JSON.parse(screen.getByTestId('insulina').textContent!)).toEqual({
        dias: somarInsulinaPorDia([completo, soInsulina]),
        nomes: { 1: 'Rápida', 2: 'Lenta' },
      }),
    )
  })

  it('trocar para Mês carrega o intervalo do mês', async () => {
    const user = montar()
    await screen.findByTestId('glicemia')
    await user.click(screen.getByRole('button', { name: 'Mês' }))
    const { inicio, fim } = intervaloDoPeriodo('mes', AGORA)
    await waitFor(() => expect(listarRegistros).toHaveBeenLastCalledWith(inicio, fim))
    await waitFor(() =>
      expect(JSON.parse(screen.getByTestId('glicemia').textContent!)).toMatchObject({
        inicio: inicio.getTime(), fim: fim.getTime(),
      }),
    )
  })

  it('sem registros mostra mensagem e nenhum gráfico', async () => {
    vi.mocked(listarRegistros).mockResolvedValue([])
    montar()
    expect(await screen.findByText('Nenhum registro neste período.')).toBeInTheDocument()
    expect(screen.queryByTestId('glicemia')).toBeNull()
    expect(screen.queryByTestId('insulina')).toBeNull()
  })

  it('erro de carga mostra mensagem e Tentar de novo, sem texto de vazio', async () => {
    vi.mocked(listarRegistros).mockRejectedValueOnce(new Error('x'))
    const user = montar()
    expect(await screen.findByText('Não foi possível carregar os gráficos. Verifique a conexão e tente de novo.')).toBeInTheDocument()
    expect(screen.queryByText('Nenhum registro neste período.')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByTestId('glicemia')).toBeInTheDocument()
  })

  it('ignora carga antiga que termina depois da nova', async () => {
    let resolverVelha!: (r: Registro[]) => void
    vi.mocked(listarRegistros)
      .mockReset()
      .mockImplementationOnce(() => new Promise((res) => { resolverVelha = res }))
      .mockResolvedValue([])
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Mês' }))
    expect(await screen.findByText('Nenhum registro neste período.')).toBeInTheDocument()
    resolverVelha([completo])
    await Promise.resolve()
    expect(screen.queryByTestId('glicemia')).toBeNull()
  })

  it('ao voltar para a aba, busca de novo o período atual', async () => {
    montar()
    await screen.findByTestId('glicemia')
    const antes = vi.mocked(listarRegistros).mock.calls.length
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    await waitFor(() => expect(vi.mocked(listarRegistros).mock.calls.length).toBe(antes + 1))
  })

  it('depois da meia-noite, busca o intervalo do novo dia', async () => {
    montar()
    await screen.findByTestId('glicemia')
    const amanha = new Date('2026-12-22T00:10:00-03:00')
    vi.setSystemTime(amanha)
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    const { inicio, fim } = intervaloDoPeriodo('dia', amanha)
    await waitFor(() => expect(listarRegistros).toHaveBeenLastCalledWith(inicio, fim))
  })
})
