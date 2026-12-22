import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabase } from './supabase'
import { convidarResponsavel, listarResponsaveis, revogarResponsavel } from './responsaveis'
import { salvarNomesInsulina } from './config'

vi.mock('./supabase', () => ({ supabase: { from: vi.fn(), functions: { invoke: vi.fn() } } }))

const invoke = () => vi.mocked(supabase.functions.invoke)

describe('responsaveis', () => {
  beforeEach(() => {
    vi.mocked(supabase.from).mockReset()
    invoke().mockReset()
  })

  it('convidarResponsavel conclui quando a função responde ok', async () => {
    invoke().mockResolvedValue({ data: { ok: true }, error: null } as never)
    await expect(convidarResponsavel('mae@exemplo.com')).resolves.toBeUndefined()
    expect(invoke()).toHaveBeenCalledWith('convidar-responsavel', { body: { email: 'mae@exemplo.com' } })
  })
  it('convidarResponsavel lança a mensagem do corpo do erro', async () => {
    const context = { json: vi.fn().mockResolvedValue({ ok: false, erro: 'E-mail inválido.' }) }
    invoke().mockResolvedValue({ data: null, error: { context } } as never)
    await expect(convidarResponsavel('x')).rejects.toThrow('E-mail inválido.')
  })
  it('convidarResponsavel usa a mensagem padrão quando o corpo não pode ser lido', async () => {
    const context = { json: vi.fn().mockRejectedValue(new Error('x')) }
    invoke().mockResolvedValue({ data: null, error: { context } } as never)
    await expect(convidarResponsavel('x')).rejects.toThrow('Não foi possível enviar o convite. Tente de novo.')
  })
  it('convidarResponsavel usa a mensagem padrão em erro de rede (sem context)', async () => {
    invoke().mockResolvedValue({ data: null, error: new Error('relay') } as never)
    await expect(convidarResponsavel('x')).rejects.toThrow('Não foi possível enviar o convite. Tente de novo.')
  })
  it('revogarResponsavel falha quando nenhuma linha é apagada', async () => {
    const select = vi.fn().mockResolvedValue({ data: [], error: null })
    vi.mocked(supabase.from).mockReturnValue({ delete: () => ({ eq: () => ({ select }) }) } as never)
    await expect(revogarResponsavel('a@b.c')).rejects.toThrow('Acesso não encontrado.')
  })
  it('revogarResponsavel conclui quando uma linha é apagada', async () => {
    const select = vi.fn().mockResolvedValue({ data: [{ email: 'a@b.c' }], error: null })
    vi.mocked(supabase.from).mockReturnValue({ delete: () => ({ eq: () => ({ select }) }) } as never)
    await expect(revogarResponsavel('a@b.c')).resolves.toBeUndefined()
  })
  it('listarResponsaveis converte as linhas', async () => {
    const order = vi.fn().mockResolvedValue({ data: [{ email: 'a@b.c', convidado_em: '2026-12-21T12:00:00Z' }], error: null })
    vi.mocked(supabase.from).mockReturnValue({ select: () => ({ order }) } as never)
    await expect(listarResponsaveis()).resolves.toEqual([{ email: 'a@b.c', convidadoEm: '2026-12-21T12:00:00Z' }])
  })
  it('salvarNomesInsulina falha quando nenhuma linha é afetada', async () => {
    const select = vi.fn().mockResolvedValue({ data: [], error: null })
    vi.mocked(supabase.from).mockReturnValue({ update: () => ({ eq: () => ({ select }) }) } as never)
    await expect(salvarNomesInsulina({ 1: 'a', 2: 'b' })).rejects.toThrow('Ajustes não encontrados.')
  })
})
