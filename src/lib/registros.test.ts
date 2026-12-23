import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabase } from './supabase'
import { apagarRegistro, atualizarRegistro } from './registros'

vi.mock('./supabase', () => ({ supabase: { from: vi.fn() } }))

const novo = {
  medidoEm: '2026-12-21T11:15:00.000Z', glicemiaMgdl: 100, momento: 'outro' as const,
  refeicao: null, insulinaUnidades: null, insulinaTipo: null,
}

// Encadeamento do PostgREST: update/delete → eq → select (resolve com o resultado).
function cadeia(resultado: unknown) {
  const select = vi.fn().mockResolvedValue(resultado)
  const eq = vi.fn().mockReturnValue({ select })
  const op = vi.fn().mockReturnValue({ eq })
  vi.mocked(supabase.from).mockReturnValue({ update: op, delete: op } as never)
}

describe('registros', () => {
  beforeEach(() => vi.mocked(supabase.from).mockReset())

  it('atualizarRegistro falha quando nenhuma linha é afetada', async () => {
    cadeia({ data: [], error: null })
    await expect(atualizarRegistro('x', novo)).rejects.toThrow('Registro não encontrado.')
  })
  it('atualizarRegistro conclui quando uma linha é afetada', async () => {
    cadeia({ data: [{ id: 'x' }], error: null })
    await expect(atualizarRegistro('x', novo)).resolves.toBeUndefined()
  })
  it('apagarRegistro falha quando nenhuma linha é afetada', async () => {
    cadeia({ data: [], error: null })
    await expect(apagarRegistro('x')).rejects.toThrow('Registro não encontrado.')
  })
  it('apagarRegistro repassa o erro do Supabase', async () => {
    cadeia({ data: null, error: { message: 'boom' } })
    await expect(apagarRegistro('x')).rejects.toThrow('boom')
  })
})
