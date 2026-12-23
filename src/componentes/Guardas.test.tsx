import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Papel } from '../tipos'
import App from '../App'
import { Layout } from './Layout'

const estado: { email: string | null; papel: Papel | null; carregando: boolean; erro: boolean } = {
  email: null,
  papel: null,
  carregando: false,
  erro: false,
}
const tentarDeNovo = vi.fn()
vi.mock('../lib/sessao', () => ({
  useSessao: () => ({ carregando: estado.carregando, erro: estado.erro, tentarDeNovo, email: estado.email, papel: estado.papel, sair: vi.fn() }),
  SessaoProvider: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('../lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: vi.fn(), resetPasswordForEmail: vi.fn(), updateUser: vi.fn() } },
  linkDeEntrada: { tipo: 'senha', email: 'a@b.com' },
}))

function renderEm(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <App />
    </MemoryRouter>,
  )
}

describe('guardas de rota', () => {
  beforeEach(() => {
    estado.email = 'a@b.com'
    estado.papel = 'responsavel'
    estado.carregando = false
    estado.erro = false
  })

  it('carregando mostra aviso, sem redirecionar', () => {
    estado.carregando = true
    estado.email = null
    renderEm('/historico')
    expect(screen.getByText('Carregando…')).toBeInTheDocument()
  })

  it('erro ao verificar acesso mostra tentar de novo', async () => {
    estado.erro = true
    estado.papel = null
    renderEm('/historico')
    expect(screen.getByText('Não foi possível verificar seu acesso. Verifique a conexão e tente de novo.')).toBeInTheDocument()
    expect(screen.queryByText(/não tem acesso/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(tentarDeNovo).toHaveBeenCalled()
  })

  it('responsável em /registrar vai para Histórico', () => {
    renderEm('/registrar')
    expect(screen.getByRole('heading', { name: 'Histórico' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Registrar' })).not.toBeInTheDocument()
  })

  it('responsável em /responsaveis vai para Histórico', () => {
    renderEm('/responsaveis')
    expect(screen.getByRole('heading', { name: 'Histórico' })).toBeInTheDocument()
  })

  it('dono em / vai para Registrar', () => {
    estado.papel = 'dono'
    renderEm('/')
    expect(screen.getByRole('heading', { name: 'Registrar' })).toBeInTheDocument()
  })

  it('sem e-mail mostra a página Entrar', () => {
    estado.email = null
    estado.papel = null
    renderEm('/historico')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('responsável abre Trocar senha', () => {
    renderEm('/senha')
    expect(screen.getByRole('heading', { name: 'Trocar senha' })).toBeInTheDocument()
  })

  it('criar senha fica fora do menu e abre sem papel', () => {
    estado.papel = null
    renderEm('/criar-senha')
    expect(screen.getByRole('heading', { name: 'Criar sua senha' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('sem e-mail em /senha vai para a página Entrar', () => {
    estado.email = null
    estado.papel = null
    renderEm('/senha')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('e-mail sem papel mostra aviso e botão Sair', () => {
    estado.papel = null
    renderEm('/historico')
    expect(
      screen.getByText('Este e-mail não tem acesso. Peça um convite à pessoa dona da conta.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument()
  })
})

describe('Layout', () => {
  function renderLayout() {
    return render(
      <MemoryRouter>
        <Layout />
      </MemoryRouter>,
    )
  }

  it('dono vê todos os links', () => {
    estado.papel = 'dono'
    renderLayout()
    for (const nome of ['Registrar', 'Histórico', 'Gráficos', 'Responsáveis', 'Ajustes', 'Senha']) {
      expect(screen.getAllByRole('link', { name: nome }).length).toBeGreaterThan(0)
    }
  })

  it('responsável vê só Histórico e Gráficos', () => {
    estado.papel = 'responsavel'
    renderLayout()
    expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual(
      expect.arrayContaining(['Histórico', 'Gráficos', 'Senha']),
    )
    for (const nome of ['Registrar', 'Responsáveis', 'Ajustes']) {
      expect(screen.queryByRole('link', { name: nome })).not.toBeInTheDocument()
    }
  })
})
