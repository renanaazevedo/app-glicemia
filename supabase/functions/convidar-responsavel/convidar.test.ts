import { afterEach, describe, expect, it, vi } from 'vitest'
import { convidar, type DepsConvite } from './convidar'

function criarDeps(opcoes: {
  convite?: 'enviado' | 'ja_existe'
  falhaAoSalvar?: boolean
  jaExistia?: boolean
  falhaAoConvidar?: boolean
  falhaAoEnviarLink?: boolean
} = {}) {
  const chamadas: string[] = []
  const deps: DepsConvite = {
    emailDono: async () => 'dono@exemplo.com',
    existeResponsavel: async (email) => {
      chamadas.push(`existe:${email}`)
      return opcoes.jaExistia ?? false
    },
    removerResponsavel: async (email) => {
      chamadas.push(`remover:${email}`)
    },
    salvarResponsavel: async (email) => {
      chamadas.push(`salvar:${email}`)
      if (opcoes.falhaAoSalvar) throw new Error('falha no banco')
    },
    convidarNovoUsuario: async (email) => {
      chamadas.push(`convidar:${email}`)
      if (opcoes.falhaAoConvidar) throw new Error('smtp fora do ar')
      return opcoes.convite ?? 'enviado'
    },
    enviarLinkDeSenha: async (email) => {
      chamadas.push(`link:${email}`)
      if (opcoes.falhaAoEnviarLink) throw new Error('smtp fora do ar')
    },
  }
  return { deps, chamadas }
}

const NEGADO = {
  status: 403,
  corpo: { ok: false, erro: 'Só a pessoa dona da conta pode convidar.' },
}

describe('convidar', () => {
  afterEach(() => vi.restoreAllMocks())

  it('recusa chamador que não é o dono', async () => {
    const { deps, chamadas } = criarDeps()
    expect(await convidar(deps, 'mae@exemplo.com', 'x@exemplo.com')).toEqual(NEGADO)
    expect(chamadas).toEqual([])
  })

  it('recusa chamador nulo', async () => {
    const { deps, chamadas } = criarDeps()
    expect(await convidar(deps, null, 'x@exemplo.com')).toEqual(NEGADO)
    expect(chamadas).toEqual([])
  })

  it('recusa e-mail inválido', async () => {
    const { deps, chamadas } = criarDeps()
    expect(await convidar(deps, 'dono@exemplo.com', 'nao-e-email')).toEqual({
      status: 400,
      corpo: { ok: false, erro: 'E-mail inválido.' },
    })
    expect(chamadas).toEqual([])
  })

  it('recusa o e-mail do próprio dono', async () => {
    const { deps, chamadas } = criarDeps()
    expect(await convidar(deps, 'dono@exemplo.com', 'DONO@exemplo.com')).toEqual({
      status: 400,
      corpo: { ok: false, erro: 'Esse e-mail já é o da conta principal.' },
    })
    expect(chamadas).toEqual([])
  })

  it('normaliza o e-mail, salva e convida', async () => {
    const { deps, chamadas } = criarDeps()
    const r = await convidar(deps, 'Dono@exemplo.com', '  Mae@Exemplo.com ')
    expect(r).toEqual({ status: 200, corpo: { ok: true } })
    expect(chamadas).toEqual([
      'existe:mae@exemplo.com',
      'salvar:mae@exemplo.com',
      'convidar:mae@exemplo.com',
    ])
  })

  it('reconvite: usuário já existe, envia link para criar senha', async () => {
    const { deps, chamadas } = criarDeps({ convite: 'ja_existe' })
    const r = await convidar(deps, 'dono@exemplo.com', 'mae@exemplo.com')
    expect(r).toEqual({ status: 200, corpo: { ok: true } })
    expect(chamadas).toEqual([
      'existe:mae@exemplo.com',
      'salvar:mae@exemplo.com',
      'convidar:mae@exemplo.com',
      'link:mae@exemplo.com',
    ])
  })

  it('devolve 500 quando salvar falha', async () => {
    const { deps } = criarDeps({ falhaAoSalvar: true })
    expect(await convidar(deps, 'dono@exemplo.com', 'mae@exemplo.com')).toEqual({
      status: 500,
      corpo: { ok: false, erro: 'Não foi possível enviar o convite. Tente de novo.' },
    })
  })

  const ERRO_500 = {
    status: 500,
    corpo: { ok: false, erro: 'Não foi possível enviar o convite. Tente de novo.' },
  }

  it('registra o erro original no log quando falha', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { deps } = criarDeps({ falhaAoConvidar: true })
    await convidar(deps, 'dono@exemplo.com', 'mae@exemplo.com')
    expect(log).toHaveBeenCalled()
    expect(JSON.stringify(log.mock.calls)).toContain('smtp fora do ar')
  })

  it('falha no envio para e-mail novo remove o responsável e devolve 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { deps, chamadas } = criarDeps({ falhaAoConvidar: true })
    expect(await convidar(deps, 'dono@exemplo.com', 'mae@exemplo.com')).toEqual(ERRO_500)
    expect(chamadas).toContain('remover:mae@exemplo.com')
  })

  it('falha no envio para e-mail que já era responsável mantém a linha', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { deps, chamadas } = criarDeps({ falhaAoConvidar: true, jaExistia: true })
    expect(await convidar(deps, 'dono@exemplo.com', 'mae@exemplo.com')).toEqual(ERRO_500)
    expect(chamadas.some((c) => c.startsWith('remover:'))).toBe(false)
  })

  it('falha no envio do link de reconvite para e-mail novo também remove', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { deps, chamadas } = criarDeps({ convite: 'ja_existe', falhaAoEnviarLink: true })
    expect(await convidar(deps, 'dono@exemplo.com', 'mae@exemplo.com')).toEqual(ERRO_500)
    expect(chamadas).toContain('remover:mae@exemplo.com')
  })
})
