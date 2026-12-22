import { act, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SessaoProvider, useSessao } from './sessao'

type Cb = (evento: string, sessao: { user: { email: string } } | null) => void
const h = vi.hoisted(() => ({
  cb: null as null | ((e: string, s: { user: { email: string } } | null) => void),
  rpc: vi.fn(),
  unsubscribe: vi.fn(),
}))
vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: (cb: Cb) => {
        h.cb = cb
        return { data: { subscription: { unsubscribe: h.unsubscribe } } }
      },
      signOut: vi.fn(),
    },
    rpc: h.rpc,
  },
}))

function Sonda() {
  const s = useSessao()
  return (
    <p data-testid="s">
      {JSON.stringify({ c: s.carregando, e: s.email, p: s.papel, erro: s.erro })}
    </p>
  )
}
const lido = () => JSON.parse(screen.getByTestId('s').textContent!)
const entrar = (email: string | null) =>
  act(async () => h.cb!(email ? 'SIGNED_IN' : 'SIGNED_OUT', email ? { user: { email } } : null))

function adiavel() {
  let resolve!: (v: unknown) => void
  const p = new Promise((r) => (resolve = r))
  return { p, resolve }
}

describe('SessaoProvider', () => {
  let desmontar: () => void
  beforeEach(() => {
    h.rpc.mockReset()
    h.unsubscribe.mockReset()
    ;({ unmount: desmontar } = render(
      <SessaoProvider>
        <Sonda />
      </SessaoProvider>,
    ))
  })

  it('começa carregando e passa a ter o papel', async () => {
    expect(lido().c).toBe(true)
    h.rpc.mockResolvedValue({ data: 'dono', error: null })
    await entrar('a@b.com')
    await waitFor(() => expect(lido()).toMatchObject({ c: false, e: 'a@b.com', p: 'dono', erro: false }))
  })

  it('erro na RPC vira estado de erro, não papel nulo', async () => {
    h.rpc.mockResolvedValue({ data: null, error: new Error('x') })
    await entrar('a@b.com')
    await waitFor(() => expect(lido()).toMatchObject({ c: false, e: 'a@b.com', p: null, erro: true }))
  })

  it('RPC rejeitada também vira erro', async () => {
    h.rpc.mockRejectedValue(new Error('rede'))
    await entrar('a@b.com')
    await waitFor(() => expect(lido()).toMatchObject({ c: false, erro: true }))
  })

  it('SIGNED_OUT limpa e descarta resultado tardio da sessão anterior', async () => {
    const d = adiavel()
    h.rpc.mockReturnValue(d.p)
    await entrar('a@b.com')
    await entrar(null)
    expect(lido()).toMatchObject({ c: false, e: null, p: null })
    await act(async () => {
      d.resolve({ data: 'dono', error: null })
      await d.p
      await new Promise((r) => setTimeout(r, 10))
    })
    expect(lido()).toMatchObject({ e: null, p: null })
  })

  it('troca de usuário limpa o papel antigo enquanto carrega', async () => {
    h.rpc.mockResolvedValueOnce({ data: 'dono', error: null })
    await entrar('a@b.com')
    await waitFor(() => expect(lido().p).toBe('dono'))
    const d = adiavel()
    h.rpc.mockReturnValue(d.p)
    await entrar('c@d.com')
    expect(lido()).toMatchObject({ c: true, p: null })
  })

  it('cancela a assinatura ao desmontar', () => {
    expect(h.unsubscribe).not.toHaveBeenCalled()
    desmontar()
    expect(h.unsubscribe).toHaveBeenCalledTimes(1)
  })
})
