import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { convidarResponsavel, listarResponsaveis, revogarResponsavel } from '../lib/responsaveis'
import Responsaveis from './Responsaveis'

vi.mock('../lib/responsaveis', () => ({
  listarResponsaveis: vi.fn(), convidarResponsavel: vi.fn(), revogarResponsavel: vi.fn(),
}))

const mae = { email: 'mae@exemplo.com', convidadoEm: '2026-12-21T12:00:00-03:00' }

describe('Responsaveis', () => {
  beforeEach(() => {
    vi.mocked(listarResponsaveis).mockReset().mockResolvedValue([mae])
    vi.mocked(convidarResponsavel).mockReset().mockResolvedValue(undefined)
    vi.mocked(revogarResponsavel).mockReset().mockResolvedValue(undefined)
  })
  afterEach(() => vi.restoreAllMocks())

  it('lista e-mails com a data do convite e a explicação', async () => {
    render(<Responsaveis />)
    expect(await screen.findByText('mae@exemplo.com')).toBeInTheDocument()
    expect(screen.getByText('convidado em 21/12/2026')).toBeInTheDocument()
    expect(screen.getByText(/Quem você convidar recebe um e-mail/)).toBeInTheDocument()
  })
  it('lista vazia mostra o texto de vazio', async () => {
    vi.mocked(listarResponsaveis).mockResolvedValue([])
    render(<Responsaveis />)
    expect(await screen.findByText('Ninguém tem acesso ao seu acompanhamento ainda.')).toBeInTheDocument()
  })
  it('erro de carga mostra erro e tentar de novo, nunca o vazio', async () => {
    vi.mocked(listarResponsaveis).mockRejectedValueOnce(new Error('x'))
    const user = userEvent.setup()
    render(<Responsaveis />)
    expect(await screen.findByText('Não foi possível carregar a lista. Verifique a conexão e tente de novo.')).toBeInTheDocument()
    expect(screen.queryByText('Ninguém tem acesso ao seu acompanhamento ainda.')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('mae@exemplo.com')).toBeInTheDocument()
  })
  it('envia convite (com trim), avisa, limpa o campo e recarrega', async () => {
    const user = userEvent.setup()
    vi.mocked(listarResponsaveis).mockResolvedValue([])
    render(<Responsaveis />)
    await screen.findByText('Ninguém tem acesso ao seu acompanhamento ainda.')
    const campo = screen.getByLabelText('E-mail do responsável')
    expect(campo).toHaveAttribute('type', 'email')
    expect(campo).toHaveAttribute('autocomplete', 'email')
    expect(campo).toHaveAttribute('inputmode', 'email')
    await user.type(campo, '  mae@exemplo.com ')
    vi.mocked(listarResponsaveis).mockResolvedValue([mae])
    await user.click(screen.getByRole('button', { name: 'Enviar convite' }))
    expect(convidarResponsavel).toHaveBeenCalledWith('mae@exemplo.com')
    expect(await screen.findByText('Convite enviado para mae@exemplo.com.')).toBeInTheDocument()
    expect(campo).toHaveValue('')
    expect(await screen.findByText('convidado em 21/12/2026')).toBeInTheDocument()
  })
  it('mostra a mensagem quando o convite falha', async () => {
    vi.mocked(convidarResponsavel).mockRejectedValue(new Error('E-mail inválido.'))
    const user = userEvent.setup()
    render(<Responsaveis />)
    await screen.findByText('mae@exemplo.com')
    await user.type(screen.getByLabelText('E-mail do responsável'), 'x')
    await user.click(screen.getByRole('button', { name: 'Enviar convite' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail inválido.')
  })
  it('desabilita o envio enquanto envia', async () => {
    let fim!: () => void
    vi.mocked(convidarResponsavel).mockReturnValue(new Promise<void>((r) => { fim = r }))
    const user = userEvent.setup()
    render(<Responsaveis />)
    await screen.findByText('mae@exemplo.com')
    await user.type(screen.getByLabelText('E-mail do responsável'), 'a@b.c')
    await user.click(screen.getByRole('button', { name: 'Enviar convite' }))
    expect(screen.getByRole('button', { name: /Enviando/ })).toBeDisabled()
    fim()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enviar convite' })).toBeEnabled())
  })
  it('remove o acesso após confirmar', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    render(<Responsaveis />)
    await screen.findByText('mae@exemplo.com')
    vi.mocked(listarResponsaveis).mockResolvedValue([])
    await user.click(screen.getByRole('button', { name: 'Remover acesso' }))
    expect(confirmar).toHaveBeenCalledWith('Remover o acesso de mae@exemplo.com?')
    expect(revogarResponsavel).toHaveBeenCalledWith('mae@exemplo.com')
    await waitFor(() => expect(screen.queryByText('mae@exemplo.com')).not.toBeInTheDocument())
  })
  it('não remove quando não confirma', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const user = userEvent.setup()
    render(<Responsaveis />)
    await screen.findByText('mae@exemplo.com')
    await user.click(screen.getByRole('button', { name: 'Remover acesso' }))
    expect(revogarResponsavel).not.toHaveBeenCalled()
  })
  it('mantém o item e mostra erro quando a remoção falha', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(revogarResponsavel).mockRejectedValue(new Error('x'))
    const user = userEvent.setup()
    render(<Responsaveis />)
    await screen.findByText('mae@exemplo.com')
    await user.click(screen.getByRole('button', { name: 'Remover acesso' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível remover o acesso. Tente de novo.')
    expect(screen.getByText('mae@exemplo.com')).toBeInTheDocument()
  })
})
