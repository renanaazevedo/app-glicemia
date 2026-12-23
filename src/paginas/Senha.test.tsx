import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabase } from '../lib/supabase'
import Senha from './Senha'

const sessao: { email: string | null; carregando: boolean } = { email: 'pessoa@exemplo.com', carregando: false }
vi.mock('../lib/sessao', () => ({
  useSessao: () => ({ ...sessao, papel: 'responsavel', erro: false, tentarDeNovo: vi.fn(), sair: vi.fn() }),
}))
type Link = { tipo: 'senha'; email: string } | { tipo: 'erro' } | null
const LINK_DA_PESSOA: Link = { tipo: 'senha', email: 'pessoa@exemplo.com' }
const link = vi.hoisted(() => ({ valor: null as unknown }))
vi.mock('../lib/supabase', () => ({
  supabase: { auth: { updateUser: vi.fn() } },
  get linkDeEntrada() {
    return link.valor
  },
}))

const atualizar = vi.mocked(supabase.auth.updateUser)

function renderizar(modo: 'criar' | 'trocar') {
  return render(
    <MemoryRouter initialEntries={[modo === 'criar' ? '/criar-senha' : '/senha']}>
      <Routes>
        <Route path="/criar-senha" element={<Senha modo="criar" />} />
        <Route path="/senha" element={<Senha modo="trocar" />} />
        <Route path="/" element={<p>Página inicial</p>} />
        <Route path="/entrar" element={<p>Página de entrada</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function preencher(senha: string, repetida = senha) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Nova senha', { exact: true }), senha)
  await user.type(screen.getByLabelText('Repita a nova senha'), repetida)
  await user.click(screen.getByRole('button', { name: 'Salvar senha' }))
  return user
}

describe('Senha', () => {
  beforeEach(() => {
    sessao.email = 'pessoa@exemplo.com'
    sessao.carregando = false
    link.valor = LINK_DA_PESSOA
    atualizar.mockReset()
  })

  it('criar: salva a senha e vai para a página inicial', async () => {
    atualizar.mockResolvedValue({ data: {}, error: null } as never)
    renderizar('criar')
    expect(screen.getByRole('heading', { name: 'Criar sua senha' })).toBeInTheDocument()
    expect(screen.getByText('pessoa@exemplo.com')).toBeInTheDocument()
    await preencher('nova-senha-123')
    expect(atualizar).toHaveBeenCalledWith({ password: 'nova-senha-123' })
    expect(await screen.findByText('Página inicial')).toBeInTheDocument()
  })

  it('trocar: salva, confirma e limpa os campos', async () => {
    atualizar.mockResolvedValue({ data: {}, error: null } as never)
    renderizar('trocar')
    expect(screen.getByRole('heading', { name: 'Trocar senha' })).toBeInTheDocument()
    await preencher('nova-senha-123')
    expect(await screen.findByRole('status')).toHaveTextContent('Senha alterada.')
    expect(screen.getByLabelText('Nova senha', { exact: true })).toHaveValue('')
    expect(screen.getByLabelText('Repita a nova senha')).toHaveValue('')
  })

  it('senha curta não é enviada', async () => {
    renderizar('trocar')
    await preencher('curta')
    expect(screen.getByRole('alert')).toHaveTextContent('A senha precisa ter pelo menos 8 caracteres.')
    expect(atualizar).not.toHaveBeenCalled()
  })

  it('repetição diferente não é enviada', async () => {
    renderizar('trocar')
    await preencher('nova-senha-123', 'nova-senha-124')
    expect(screen.getByRole('alert')).toHaveTextContent('As senhas não são iguais.')
    expect(atualizar).not.toHaveBeenCalled()
  })

  it('mesma senha de antes mostra aviso próprio', async () => {
    atualizar.mockResolvedValue({ data: {}, error: { code: 'same_password', message: 'x' } } as never)
    renderizar('trocar')
    await preencher('senha-antiga-1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Essa já é a sua senha atual. Escolha outra.')
  })

  it('outra falha pede para tentar de novo', async () => {
    atualizar.mockRejectedValue(new Error('rede'))
    renderizar('trocar')
    await preencher('nova-senha-123')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível salvar a senha. Verifique a conexão e tente de novo.',
    )
  })

  it('criar sem sessão (link vencido) explica e leva para a entrada', async () => {
    sessao.email = null
    renderizar('criar')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Este link não vale mais. Na tela de entrada, use "Esqueci minha senha" para receber outro.',
    )
    expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Ir para a entrada' }))
    expect(screen.getByText('Página de entrada')).toBeInTheDocument()
  })

  it('criar com link vencido e outra pessoa logada não mostra o formulário', () => {
    link.valor = { tipo: 'erro' }
    renderizar('criar')
    expect(screen.getByRole('alert')).toHaveTextContent('Este link não vale mais.')
    expect(screen.queryByLabelText('Nova senha', { exact: true })).not.toBeInTheDocument()
  })

  it('criar com link de outra conta (link que falhou ao abrir) não mostra o formulário', () => {
    link.valor = { tipo: 'senha', email: 'mae@exemplo.com' }
    renderizar('criar')
    expect(screen.getByRole('alert')).toHaveTextContent('Este link não vale mais.')
    expect(screen.queryByLabelText('Nova senha', { exact: true })).not.toBeInTheDocument()
  })

  it('criar aberto sem link, já logado, vai para Trocar senha', () => {
    link.valor = null
    renderizar('criar')
    expect(screen.getByRole('heading', { name: 'Trocar senha' })).toBeInTheDocument()
  })

  it('senha recusada pelo servidor como fraca mostra a regra', async () => {
    atualizar.mockResolvedValue({ data: {}, error: { code: 'weak_password', message: 'x' } } as never)
    renderizar('trocar')
    await preencher('nova-senha-123')
    expect(await screen.findByRole('alert')).toHaveTextContent('A senha precisa ter pelo menos 8 caracteres.')
  })

  it('sessão encerrada ao salvar pede para entrar de novo', async () => {
    atualizar.mockResolvedValue({ data: {}, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } } as never)
    renderizar('trocar')
    await preencher('nova-senha-123')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sua sessão terminou. Entre de novo ou use "Esqueci minha senha" na tela de entrada.',
    )
  })

  it('criar enquanto a sessão carrega mostra aviso de carregamento', () => {
    sessao.email = null
    sessao.carregando = true
    renderizar('criar')
    expect(screen.getByRole('status')).toHaveTextContent('Carregando…')
  })
})
