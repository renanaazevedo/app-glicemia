import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabase } from '../lib/supabase'
import Entrar from './Entrar'

const sessao: { email: string | null; carregando: boolean } = { email: null, carregando: false }
vi.mock('../lib/sessao', () => ({
  useSessao: () => ({ ...sessao, papel: null, erro: false, tentarDeNovo: vi.fn(), sair: vi.fn() }),
}))
vi.mock('../lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: vi.fn(), resetPasswordForEmail: vi.fn() } },
}))

const entrarComSenha = vi.mocked(supabase.auth.signInWithPassword)
const pedirNovaSenha = vi.mocked(supabase.auth.resetPasswordForEmail)

function renderizar() {
  return render(
    <MemoryRouter initialEntries={['/entrar']}>
      <Routes>
        <Route path="/entrar" element={<Entrar />} />
        <Route path="/" element={<p>Página inicial</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function entrar(senha = 'senha-certa') {
  const user = userEvent.setup()
  renderizar()
  await user.type(screen.getByLabelText('E-mail'), 'pessoa@exemplo.com')
  await user.type(screen.getByLabelText('Senha'), senha)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
  return user
}

async function abrirRecuperacao() {
  const user = userEvent.setup()
  renderizar()
  await user.type(screen.getByLabelText('E-mail'), 'pessoa@exemplo.com')
  await user.click(screen.getByRole('button', { name: 'Esqueci minha senha' }))
  return user
}

describe('Entrar', () => {
  beforeEach(() => {
    sessao.email = null
    sessao.carregando = false
    entrarComSenha.mockReset()
    pedirNovaSenha.mockReset()
  })

  it('entra com e-mail e senha', async () => {
    entrarComSenha.mockResolvedValue({ data: {}, error: null } as never)
    await entrar()
    expect(entrarComSenha).toHaveBeenCalledWith({ email: 'pessoa@exemplo.com', password: 'senha-certa' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('e-mail ou senha errados mostram aviso claro', async () => {
    entrarComSenha.mockResolvedValue({ data: {}, error: { code: 'invalid_credentials', message: 'x' } } as never)
    await entrar('errada')
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.')
  })

  it('outra falha pede para verificar a conexão', async () => {
    entrarComSenha.mockResolvedValue({ data: {}, error: { message: 'Failed to fetch' } } as never)
    await entrar()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível entrar. Verifique a conexão e tente de novo.',
    )
  })

  it('e-mail não confirmado tem aviso próprio', async () => {
    entrarComSenha.mockResolvedValue({ data: {}, error: { code: 'email_not_confirmed', message: 'x' } } as never)
    await entrar()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este e-mail ainda não foi confirmado. Abra o link do e-mail de convite ou peça um novo convite.',
    )
  })

  it('tentativas demais pedem para esperar', async () => {
    entrarComSenha.mockResolvedValue({ data: {}, error: { status: 429, code: 'over_request_rate_limit', message: 'x' } } as never)
    await entrar()
    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas. Aguarde alguns minutos e tente de novo.')
  })

  it('falha inesperada (exceção) também mostra aviso', async () => {
    entrarComSenha.mockRejectedValue(new Error('rede'))
    await entrar()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível entrar. Verifique a conexão e tente de novo.',
    )
  })

  it('quem já entrou vai para a página inicial', () => {
    sessao.email = 'pessoa@exemplo.com'
    renderizar()
    expect(screen.getByText('Página inicial')).toBeInTheDocument()
  })

  it('esqueci minha senha envia o link para criar nova senha', async () => {
    pedirNovaSenha.mockResolvedValue({ data: {}, error: null } as never)
    const user = await abrirRecuperacao()
    expect(screen.getByLabelText('E-mail')).toHaveValue('pessoa@exemplo.com')
    expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar link' }))
    expect(pedirNovaSenha).toHaveBeenCalledWith('pessoa@exemplo.com', {
      redirectTo: `${window.location.origin}/criar-senha`,
    })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Se este e-mail tiver acesso, enviamos um link para criar uma nova senha.',
    )
  })

  it('pedidos seguidos demais pedem para esperar', async () => {
    pedirNovaSenha.mockResolvedValue({
      data: {},
      error: { code: 'over_email_send_rate_limit', status: 429, message: 'x' },
    } as never)
    const user = await abrirRecuperacao()
    await user.click(screen.getByRole('button', { name: 'Enviar link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Aguarde alguns minutos antes de pedir outro link.')
  })

  it('falha ao enviar o link mostra aviso', async () => {
    pedirNovaSenha.mockResolvedValue({ data: {}, error: { message: 'x' } } as never)
    const user = await abrirRecuperacao()
    await user.click(screen.getByRole('button', { name: 'Enviar link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível enviar o link. Verifique a conexão e tente de novo.',
    )
  })

  it('voltar da recuperação mostra de novo o campo de senha', async () => {
    const user = await abrirRecuperacao()
    await user.click(screen.getByRole('button', { name: 'Voltar para entrar' }))
    expect(screen.getByLabelText('Senha')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toHaveValue('pessoa@exemplo.com')
  })
})
