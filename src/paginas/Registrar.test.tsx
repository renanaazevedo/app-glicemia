import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { obterNomesInsulina } from '../lib/config'
import { atualizarRegistro, criarRegistro, obterRegistro } from '../lib/registros'
import { RegistrarRota } from './Registrar'

vi.mock('../lib/registros', () => ({
  criarRegistro: vi.fn(), atualizarRegistro: vi.fn(), obterRegistro: vi.fn(),
}))
vi.mock('../lib/config', () => ({ obterNomesInsulina: vi.fn() }))

function Historico() {
  const { state } = useLocation()
  return <p>Histórico {state?.aviso}</p>
}

function LinkNovo() {
  return <Link to="/registrar">Novo registro</Link>
}

function montar(caminho = '/registrar') {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <LinkNovo />
      <Routes>
        <Route path="/registrar" element={<RegistrarRota />} />
        <Route path="/registrar/:id" element={<RegistrarRota />} />
        <Route path="/historico" element={<Historico />} />
      </Routes>
    </MemoryRouter>,
  )
  return user
}

const salvar = () => screen.getByRole('button', { name: /^Salvar/ })

describe('Registrar', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date('2026-12-21T08:15:00-03:00'))
    vi.mocked(obterNomesInsulina).mockResolvedValue({ 1: 'Rápida', 2: 'Lenta' })
    vi.mocked(criarRegistro).mockReset().mockResolvedValue(undefined)
    vi.mocked(atualizarRegistro).mockReset().mockResolvedValue(undefined)
    vi.mocked(obterRegistro).mockReset()
  })
  afterEach(() => vi.useRealTimers())

  it('preenche a data com o momento atual', async () => {
    montar()
    expect(await screen.findByRole('button', { name: 'Rápida' })).toBeInTheDocument()
    expect(screen.getByLabelText('Data e hora')).toHaveValue('2026-12-21T08:15')
  })

  it('salva um registro completo e vai para o histórico', async () => {
    const user = montar()
    await user.type(screen.getByLabelText('Glicemia'), '112')
    await user.click(screen.getByRole('button', { name: 'Antes da refeição' }))
    await user.click(screen.getByRole('button', { name: 'Café da manhã' }))
    await user.type(screen.getByLabelText('Dose'), '1,5')
    await user.click(await screen.findByRole('button', { name: 'Rápida' }))
    expect(screen.getByRole('button', { name: 'Rápida' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(salvar())
    await waitFor(() =>
      expect(criarRegistro).toHaveBeenCalledWith(
        expect.objectContaining({
          glicemiaMgdl: 112, insulinaUnidades: 1.5, insulinaTipo: 1, momento: 'antes', refeicao: 'cafe',
        }),
      ),
    )
    expect(await screen.findByText('Histórico Registro salvo.')).toBeInTheDocument()
  })

  it('esconde a refeição com "Outro momento"', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Antes da refeição' }))
    expect(screen.getByRole('button', { name: 'Almoço' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Outro momento' }))
    expect(screen.queryByRole('button', { name: 'Almoço' })).not.toBeInTheDocument()
  })

  it('salvar vazio mostra o erro e não chama criarRegistro', async () => {
    const user = montar()
    await user.click(salvar())
    expect(await screen.findByText('Informe a glicemia, a insulina ou as duas.')).toBeInTheDocument()
    expect(criarRegistro).not.toHaveBeenCalled()
  })

  it('glicemia fora da faixa mostra o erro no campo', async () => {
    const user = montar()
    await user.type(screen.getByLabelText('Glicemia'), '1120')
    await user.click(salvar())
    expect(
      await screen.findByText('A glicemia deve ser um número inteiro entre 20 e 600 mg/dL.'),
    ).toBeInTheDocument()
    expect(criarRegistro).not.toHaveBeenCalled()
  })

  it('edita um registro existente', async () => {
    vi.mocked(obterRegistro).mockResolvedValue({
      id: 'abc', medidoEm: new Date('2026-12-20T19:30:00-03:00').toISOString(), glicemiaMgdl: 140,
      momento: 'depois', refeicao: 'jantar', insulinaUnidades: 2, insulinaTipo: 2,
    })
    const user = montar('/registrar/abc')
    expect(await screen.findByRole('button', { name: 'Salvar alterações' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Glicemia')).toHaveValue('140'))
    expect(screen.getByLabelText('Data e hora')).toHaveValue('2026-12-20T19:30')
    expect(screen.getByLabelText('Dose')).toHaveValue('2')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() =>
      expect(atualizarRegistro).toHaveBeenCalledWith(
        'abc', expect.objectContaining({ glicemiaMgdl: 140, momento: 'depois', refeicao: 'jantar', insulinaTipo: 2 }),
      ),
    )
  })

  it('registro inexistente mostra só o erro e o link de volta', async () => {
    vi.mocked(obterRegistro).mockResolvedValue(null)
    montar('/registrar/zzz')
    expect(await screen.findByText('Registro não encontrado.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Salvar/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Glicemia')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar ao histórico' })).toHaveAttribute('href', '/historico')
  })

  it('falha ao carregar o registro mostra só o erro', async () => {
    vi.mocked(obterRegistro).mockRejectedValue(new Error('x'))
    montar('/registrar/abc')
    expect(
      await screen.findByText('Não foi possível carregar o registro. Verifique a conexão e tente de novo.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Salvar/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Glicemia')).not.toBeInTheDocument()
  })

  it('mostra erro ao falhar e mantém os dados', async () => {
    vi.mocked(criarRegistro).mockRejectedValue(new Error('x'))
    const user = montar()
    await user.type(screen.getByLabelText('Glicemia'), '112')
    await user.click(screen.getByRole('button', { name: 'Outro momento' }))
    await user.click(salvar())
    expect(
      await screen.findByText('Não foi possível salvar. Verifique a conexão e tente de novo.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Glicemia')).toHaveValue('112')
  })

  it('ao sair da edição para "Registrar" o formulário volta vazio e com a hora atual', async () => {
    vi.mocked(obterRegistro).mockResolvedValue({
      id: 'abc', medidoEm: new Date('2026-12-20T19:30:00-03:00').toISOString(), glicemiaMgdl: 140,
      momento: 'depois', refeicao: 'jantar', insulinaUnidades: 2, insulinaTipo: 2,
    })
    const user = montar('/registrar/abc')
    await waitFor(() => expect(screen.getByLabelText('Glicemia')).toHaveValue('140'))
    await user.click(screen.getByRole('link', { name: 'Novo registro' }))
    expect(await screen.findByRole('button', { name: 'Salvar' })).toBeInTheDocument()
    expect(screen.getByLabelText('Glicemia')).toHaveValue('')
    expect(screen.getByLabelText('Data e hora')).toHaveValue('2026-12-21T08:15')
  })

  it('ao sair de "Registro não encontrado" para "Registrar" mostra o formulário', async () => {
    vi.mocked(obterRegistro).mockResolvedValue(null)
    const user = montar('/registrar/zzz')
    expect(await screen.findByText('Registro não encontrado.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Novo registro' }))
    expect(await screen.findByLabelText('Glicemia')).toBeInTheDocument()
    expect(screen.queryByText('Registro não encontrado.')).not.toBeInTheDocument()
  })

  it('sem mexer na data, salva com a hora do momento de salvar', async () => {
    const user = montar()
    await user.type(screen.getByLabelText('Glicemia'), '112')
    await user.click(screen.getByRole('button', { name: 'Outro momento' }))
    vi.setSystemTime(new Date('2026-12-21T12:00:00-03:00'))
    await user.click(salvar())
    await waitFor(() => expect(criarRegistro).toHaveBeenCalled())
    expect(vi.mocked(criarRegistro).mock.calls[0][0].medidoEm).toBe(
      new Date('2026-12-21T12:00:00-03:00').toISOString(),
    )
  })

  it('ao voltar para a aba, atualiza a data se ela não foi editada', async () => {
    montar()
    expect(screen.getByLabelText('Data e hora')).toHaveValue('2026-12-21T08:15')
    vi.setSystemTime(new Date('2026-12-21T12:00:00-03:00'))
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(screen.getByLabelText('Data e hora')).toHaveValue('2026-12-21T12:00')
  })

  it('mantém a data editada pelo usuário', async () => {
    const user = montar()
    await user.type(screen.getByLabelText('Glicemia'), '112')
    await user.click(screen.getByRole('button', { name: 'Outro momento' }))
    fireEvent.change(screen.getByLabelText('Data e hora'), { target: { value: '2026-12-21T07:00' } })
    vi.setSystemTime(new Date('2026-12-21T12:00:00-03:00'))
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(screen.getByLabelText('Data e hora')).toHaveValue('2026-12-21T07:00')
    await user.click(salvar())
    await waitFor(() => expect(criarRegistro).toHaveBeenCalled())
    expect(vi.mocked(criarRegistro).mock.calls[0][0].medidoEm).toBe(
      new Date('2026-12-21T07:00:00-03:00').toISOString(),
    )
  })
})
