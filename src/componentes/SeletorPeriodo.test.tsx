import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SeletorPeriodo } from './SeletorPeriodo'

describe('SeletorPeriodo', () => {
  it('mostra o rótulo do mês exatamente como veio, sem capitalize', () => {
    render(<SeletorPeriodo escala="mes" referencia={new Date('2026-12-21T10:00:00-03:00')} agora={new Date('2026-12-21T10:00:00-03:00')} onMudar={vi.fn()} />)
    const rotulo = screen.getByText('dezembro de 2026')
    expect(rotulo).not.toHaveClass('capitalize')
  })

  it('calcula o "próximo" a partir do agora recebido, não do relógio durante a renderização', () => {
    const ref = new Date('2026-12-21T10:00:00-03:00')
    const { rerender } = render(
      <SeletorPeriodo escala="dia" referencia={ref} agora={ref} onMudar={vi.fn()} />,
    )
    expect(screen.getByRole('button', { name: 'Próximo período' })).toBeDisabled()
    rerender(
      <SeletorPeriodo escala="dia" referencia={ref} agora={new Date('2026-12-22T00:10:00-03:00')} onMudar={vi.fn()} />,
    )
    expect(screen.getByRole('button', { name: 'Próximo período' })).toBeEnabled()
  })
})
