import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { obterNomesInsulina, salvarNomesInsulina } from '../lib/config'
import Configuracoes from './Configuracoes'

vi.mock('../lib/config', () => ({ obterNomesInsulina: vi.fn(), salvarNomesInsulina: vi.fn() }))

describe('Configuracoes', () => {
  beforeEach(() => {
    vi.mocked(obterNomesInsulina).mockReset().mockResolvedValue({ 1: 'Rápida', 2: 'Lenta' })
    vi.mocked(salvarNomesInsulina).mockReset().mockResolvedValue(undefined)
  })

  async function montar() {
    const user = userEvent.setup()
    render(<Configuracoes />)
    const c1 = await screen.findByLabelText('Nome da insulina 1')
    const c2 = screen.getByLabelText('Nome da insulina 2')
    return { user, c1, c2 }
  }

  it('carrega os nomes nos campos', async () => {
    const { c1, c2 } = await montar()
    expect(c1).toHaveValue('Rápida')
    expect(c2).toHaveValue('Lenta')
  })
  it('salva os nomes (com trim) e confirma', async () => {
    const { user, c1 } = await montar()
    await user.clear(c1)
    await user.type(c1, '  Ultrarrápida ')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(salvarNomesInsulina).toHaveBeenCalledWith({ 1: 'Ultrarrápida', 2: 'Lenta' })
    expect(await screen.findByText('Ajustes salvos.')).toBeInTheDocument()
  })
  it('nome vazio (ou só espaços) mostra erro e não salva', async () => {
    const { user, c1 } = await montar()
    await user.clear(c1)
    await user.type(c1, '   ')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Dê um nome para cada tipo de insulina.')
    expect(salvarNomesInsulina).not.toHaveBeenCalled()
  })
  it('mais de 40 caracteres mostra erro e não salva', async () => {
    const { user, c2 } = await montar()
    await user.clear(c2)
    await user.type(c2, 'a'.repeat(41))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Use no máximo 40 caracteres.')
    expect(salvarNomesInsulina).not.toHaveBeenCalled()
  })
  it('erro ao salvar mostra a mensagem', async () => {
    vi.mocked(salvarNomesInsulina).mockRejectedValue(new Error('x'))
    const { user } = await montar()
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar. Verifique a conexão e tente de novo.')
  })
  it('erro de carga mostra erro e tentar de novo', async () => {
    vi.mocked(obterNomesInsulina).mockRejectedValueOnce(new Error('x'))
    const user = userEvent.setup()
    render(<Configuracoes />)
    expect(await screen.findByText('Não foi possível carregar os ajustes. Verifique a conexão e tente de novo.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Nome da insulina 1')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByLabelText('Nome da insulina 1')).toHaveValue('Rápida')
  })
})
