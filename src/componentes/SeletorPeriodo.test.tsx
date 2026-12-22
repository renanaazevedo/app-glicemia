import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SeletorPeriodo } from './SeletorPeriodo'

describe('SeletorPeriodo', () => {
  it('mostra o rótulo do mês exatamente como veio, sem capitalize', () => {
    render(<SeletorPeriodo escala="mes" referencia={new Date('2026-12-21T10:00:00-03:00')} onMudar={vi.fn()} />)
    const rotulo = screen.getByText('dezembro de 2026')
    expect(rotulo).not.toHaveClass('capitalize')
  })
})
