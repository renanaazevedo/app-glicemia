import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Papel } from '../tipos'
import App from '../App'
import { Layout } from './Layout'

const estado: { email: string | null; papel: Papel | null } = { email: null, papel: null }
vi.mock('../lib/sessao', () => ({
  useSessao: () => ({ carregando: false, email: estado.email, papel: estado.papel, sair: vi.fn() }),
  SessaoProvider: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('../lib/supabase', () => ({
  supabase: { auth: { signInWithOtp: vi.fn() } },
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
    expect(screen.getByRole('button', { name: 'Enviar link de acesso' })).toBeInTheDocument()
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
    for (const nome of ['Registrar', 'Histórico', 'Gráficos', 'Responsáveis', 'Ajustes']) {
      expect(screen.getAllByRole('link', { name: nome }).length).toBeGreaterThan(0)
    }
  })

  it('responsável vê só Histórico e Gráficos', () => {
    estado.papel = 'responsavel'
    renderLayout()
    expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual(
      expect.arrayContaining(['Histórico', 'Gráficos']),
    )
    for (const nome of ['Registrar', 'Responsáveis', 'Ajustes']) {
      expect(screen.queryByRole('link', { name: nome })).not.toBeInTheDocument()
    }
  })
})
