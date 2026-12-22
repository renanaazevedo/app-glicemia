import { describe, expect, it } from 'vitest'
import { convidar, type DepsConvite } from './convidar'

function criarDeps(opcoes: {
  convite?: 'enviado' | 'ja_existe'
  falhaAoSalvar?: boolean
} = {}) {
  const chamadas: string[] = []
  const deps: DepsConvite = {
    emailDono: async () => 'dono@exemplo.com',
    salvarResponsavel: async (email) => {
      chamadas.push(`salvar:${email}`)
      if (opcoes.falhaAoSalvar) throw new Error('falha no banco')
    },
    convidarNovoUsuario: async (email) => {
      chamadas.push(`convidar:${email}`)
      return opcoes.convite ?? 'enviado'
    },
    enviarLinkDeAcesso: async (email) => {
      chamadas.push(`link:${email}`)
    },
  }
  return { deps, chamadas }
}

const NEGADO = {
  status: 403,
  corpo: { ok: false, erro: 'Só a pessoa dona da conta pode convidar.' },
}

describe('convidar', () => {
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
    expect(chamadas).toEqual(['salvar:mae@exemplo.com', 'convidar:mae@exemplo.com'])
  })

  it('reconvite: usuário já existe, envia link de acesso', async () => {
    const { deps, chamadas } = criarDeps({ convite: 'ja_existe' })
    const r = await convidar(deps, 'dono@exemplo.com', 'mae@exemplo.com')
    expect(r).toEqual({ status: 200, corpo: { ok: true } })
    expect(chamadas).toEqual([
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
})
