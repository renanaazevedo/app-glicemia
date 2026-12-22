import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { obterNomesInsulina } from '../lib/config'
import { deslocarPeriodo, intervaloDoPeriodo } from '../lib/periodo'
import { apagarRegistro, listarRegistros } from '../lib/registros'
import { useSessao } from '../lib/sessao'
import type { Registro } from '../tipos'
import Historico from './Historico'

vi.mock('../lib/registros', () => ({ listarRegistros: vi.fn(), apagarRegistro: vi.fn() }))
vi.mock('../lib/config', () => ({ obterNomesInsulina: vi.fn() }))
vi.mock('../lib/sessao', () => ({ useSessao: vi.fn() }))

const AGORA = new Date('2026-12-21T10:00:00-03:00')

const completo: Registro = {
  id: 'a', medidoEm: '2026-12-21T08:15:00-03:00', glicemiaMgdl: 112, momento: 'antes',
  refeicao: 'cafe', insulinaUnidades: 1.5, insulinaTipo: 1,
}
const soInsulina: Registro = {
  id: 'b', medidoEm: '2026-12-21T09:00:00-03:00', glicemiaMgdl: null, momento: null,
  refeicao: null, insulinaUnidades: 2, insulinaTipo: 2,
}
const ontem: Registro = {
  id: 'c', medidoEm: '2026-12-20T20:00:00-03:00', glicemiaMgdl: 150, momento: 'outro',
  refeicao: null, insulinaUnidades: null, insulinaTipo: null,
}

function sessao(papel: 'dono' | 'responsavel') {
  vi.mocked(useSessao).mockReturnValue({
    carregando: false, email: 'x@y.z', papel, erro: false, tentarDeNovo: vi.fn(), sair: vi.fn(),
  } as ReturnType<typeof useSessao>)
}

function SondaEstado() {
  const { state } = useLocation()
  return <output data-testid="estado">{JSON.stringify(state)}</output>
}

function voltarParaAba() {
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
}

function montar(estado?: unknown) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(
    <MemoryRouter initialEntries={[{ pathname: '/historico', state: estado }]}>
      <Historico />
      <SondaEstado />
    </MemoryRouter>,
  )
  return user
}

describe('Historico', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(AGORA)
    sessao('dono')
    vi.mocked(obterNomesInsulina).mockResolvedValue({ 1: 'Rápida', 2: 'Lenta' })
    vi.mocked(listarRegistros).mockReset().mockResolvedValue([completo])
    vi.mocked(apagarRegistro).mockReset().mockResolvedValue(undefined)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('carrega o dia de hoje, depois semana, depois semana anterior', async () => {
    const user = montar()
    const dia = intervaloDoPeriodo('dia', AGORA)
    await waitFor(() => expect(listarRegistros).toHaveBeenCalledWith(dia.inicio, dia.fim))
    await user.click(screen.getByRole('button', { name: 'Semana' }))
    const sem = intervaloDoPeriodo('semana', AGORA)
    await waitFor(() => expect(listarRegistros).toHaveBeenLastCalledWith(sem.inicio, sem.fim))
    expect(screen.getByRole('button', { name: 'Semana' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Período anterior' }))
    const ant = intervaloDoPeriodo('semana', deslocarPeriodo('semana', AGORA, -1))
    await waitFor(() => expect(listarRegistros).toHaveBeenLastCalledWith(ant.inicio, ant.fim))
  })

  it('desabilita o próximo período quando ele começa no futuro', async () => {
    const user = montar()
    expect(screen.getByRole('button', { name: 'Próximo período' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Período anterior' }))
    expect(screen.getByRole('button', { name: 'Próximo período' })).toBeEnabled()
  })

  it('mostra o texto do registro completo', async () => {
    montar()
    expect(
      await screen.findByText('08:15 · 112 mg/dL · Antes da refeição · Café da manhã · 1,5 u Rápida'),
    ).toBeInTheDocument()
  })

  it('omite partes ausentes e usa nome padrão sem nomes carregados', async () => {
    vi.mocked(obterNomesInsulina).mockRejectedValue(new Error('x'))
    vi.mocked(listarRegistros).mockResolvedValue([completo, soInsulina, ontem])
    montar()
    expect(await screen.findByText('09:00 · 2 u Insulina 2')).toBeInTheDocument()
    expect(screen.getByText('20:00 · 150 mg/dL · Outro momento')).toBeInTheDocument()
  })

  it('ordena do mais recente ao mais antigo', async () => {
    vi.mocked(listarRegistros).mockResolvedValue([completo, soInsulina])
    montar()
    await screen.findByText(/^09:00/)
    const itens = screen.getAllByRole('listitem')
    expect(itens[0]).toHaveTextContent('09:00')
    expect(itens[1]).toHaveTextContent('08:15')
  })

  it('agrupa por dia na semana com cabeçalho', async () => {
    vi.mocked(listarRegistros).mockResolvedValue([ontem, completo])
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Semana' }))
    expect(await screen.findByRole('heading', { name: 'seg., 21/12' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'dom., 20/12' })).toBeInTheDocument()
  })

  it('mostra lista vazia', async () => {
    vi.mocked(listarRegistros).mockResolvedValue([])
    montar()
    expect(await screen.findByText('Nenhum registro neste período.')).toBeInTheDocument()
  })

  it('mostra erro de carga, nunca o vazio, e tenta de novo', async () => {
    vi.mocked(listarRegistros).mockRejectedValueOnce(new Error('x'))
    const user = montar()
    expect(await screen.findByText(
      'Não foi possível carregar o histórico. Verifique a conexão e tente de novo.',
    )).toBeInTheDocument()
    expect(screen.queryByText('Nenhum registro neste período.')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(/112 mg\/dL/)).toBeInTheDocument()
  })

  it('ignora resposta atrasada de período anterior', async () => {
    let soltar!: (r: Registro[]) => void
    vi.mocked(listarRegistros)
      .mockReturnValueOnce(new Promise((res) => { soltar = res }))
      .mockResolvedValueOnce([soInsulina])
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Semana' }))
    await screen.findByText(/2 u Lenta/)
    soltar([completo])
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText(/112 mg\/dL/)).not.toBeInTheDocument()
  })

  it('dono edita e apaga', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = montar()
    const item = (await screen.findByText(/112 mg\/dL/)).closest('li') as HTMLElement
    expect(within(item).getByRole('link', { name: 'Editar' })).toHaveAttribute('href', '/registrar/a')
    await user.click(within(item).getByRole('button', { name: 'Apagar' }))
    expect(window.confirm).toHaveBeenCalledWith('Apagar este registro?')
    expect(apagarRegistro).toHaveBeenCalledWith('a')
    await waitFor(() => expect(screen.queryByText(/112 mg\/dL/)).not.toBeInTheDocument())
  })

  it('não apaga se cancelar a confirmação', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const user = montar()
    await user.click(await screen.findByRole('button', { name: 'Apagar' }))
    expect(apagarRegistro).not.toHaveBeenCalled()
  })

  it('mantém o item e avisa se apagar falhar', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(apagarRegistro).mockRejectedValue(new Error('x'))
    const user = montar()
    await user.click(await screen.findByRole('button', { name: 'Apagar' }))
    expect(await screen.findByText('Não foi possível apagar. Tente de novo.')).toBeInTheDocument()
    expect(screen.getByText(/112 mg\/dL/)).toBeInTheDocument()
  })

  it('responsável não vê Editar nem Apagar', async () => {
    sessao('responsavel')
    montar()
    await screen.findByText(/112 mg\/dL/)
    expect(screen.queryByText('Editar')).not.toBeInTheDocument()
    expect(screen.queryByText('Apagar')).not.toBeInTheDocument()
  })

  it('mostra o aviso vindo do estado', async () => {
    montar({ aviso: 'Registro salvo.' })
    expect(await screen.findByText('Registro salvo.')).toBeInTheDocument()
  })

  it('limpa o aviso do estado da navegação mas mantém a mensagem na tela', async () => {
    montar({ aviso: 'Registro salvo.' })
    expect(await screen.findByText('Registro salvo.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('estado')).toHaveTextContent('null'))
    expect(screen.getByText('Registro salvo.')).toBeInTheDocument()
  })

  it('ao voltar para a aba, busca de novo o período atual', async () => {
    montar()
    await screen.findByText(/112 mg\/dL/)
    const antes = vi.mocked(listarRegistros).mock.calls.length
    voltarParaAba()
    await waitFor(() => expect(vi.mocked(listarRegistros).mock.calls.length).toBe(antes + 1))
  })

  it('depois da meia-noite, volta para o novo dia', async () => {
    montar()
    await screen.findByText(/112 mg\/dL/)
    expect(screen.getByRole('button', { name: 'Próximo período' })).toBeDisabled()
    const amanha = new Date('2026-12-22T00:10:00-03:00')
    vi.setSystemTime(amanha)
    voltarParaAba()
    const { inicio, fim } = intervaloDoPeriodo('dia', amanha)
    await waitFor(() => expect(listarRegistros).toHaveBeenLastCalledWith(inicio, fim))
    expect(screen.getByText('22/12/2026')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Próximo período' })).toBeDisabled()
  })

  it('depois da meia-noite não mexe no período que estava no passado', async () => {
    const user = montar()
    await screen.findByText(/112 mg\/dL/)
    await user.click(screen.getByRole('button', { name: 'Período anterior' }))
    vi.setSystemTime(new Date('2026-12-22T00:10:00-03:00'))
    voltarParaAba()
    expect(await screen.findByText('20/12/2026')).toBeInTheDocument()
  })
})
