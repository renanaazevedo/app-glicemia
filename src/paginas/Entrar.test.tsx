import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabase } from '../lib/supabase'
import Entrar from './Entrar'

vi.mock('../lib/supabase', () => ({
  supabase: { auth: { signInWithOtp: vi.fn() } },
}))

const otp = vi.mocked(supabase.auth.signInWithOtp)

async function enviar() {
  const user = userEvent.setup()
  render(<Entrar />)
  await user.type(screen.getByLabelText('E-mail'), 'pessoa@exemplo.com')
  await user.click(screen.getByRole('button', { name: 'Enviar link de acesso' }))
}

describe('Entrar', () => {
  beforeEach(() => otp.mockReset())

  it('envia o link e confirma', async () => {
    otp.mockResolvedValue({ data: { user: null, session: null }, error: null } as never)
    await enviar()
    expect(otp).toHaveBeenCalledWith({
      email: 'pessoa@exemplo.com',
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
    })
    expect(await screen.findByText('Enviamos um link de acesso para o seu e-mail.')).toBeInTheDocument()
  })

  it('mostra erro quando o envio falha', async () => {
    otp.mockResolvedValue({ data: { user: null, session: null }, error: new Error('x') } as never)
    await enviar()
    expect(
      await screen.findByText('Não foi possível enviar o link. Confira o e-mail ou peça um convite.'),
    ).toBeInTheDocument()
  })
})
