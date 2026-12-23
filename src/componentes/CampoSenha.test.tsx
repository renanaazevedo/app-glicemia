import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { CampoSenha } from './CampoSenha'

function Exemplo() {
  const [valor, setValor] = useState('')
  return <CampoSenha rotulo="Senha" valor={valor} aoMudar={setValor} autoComplete="current-password" />
}

describe('CampoSenha', () => {
  it('começa oculta e alterna entre mostrar e ocultar', async () => {
    const user = userEvent.setup()
    render(<Exemplo />)
    const campo = screen.getByLabelText('Senha')
    await user.type(campo, 'segredo-123')
    expect(campo).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(campo).toHaveAttribute('type', 'text')
    expect(campo).toHaveValue('segredo-123')
    expect(screen.getByRole('button', { name: 'Ocultar senha' })).toHaveTextContent('Ocultar')

    await user.click(screen.getByRole('button', { name: 'Ocultar senha' }))
    expect(campo).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: 'Mostrar senha' })).toHaveTextContent('Mostrar')
  })

  it('o botão não envia o formulário', async () => {
    const user = userEvent.setup()
    let enviado = false
    render(
      <form onSubmit={(e) => { e.preventDefault(); enviado = true }}>
        <Exemplo />
      </form>,
    )
    await user.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(enviado).toBe(false)
  })
})
