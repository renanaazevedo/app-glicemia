import { describe, expect, it } from 'vitest'
import { lerLinkDeEntrada, linkValePara } from './linkDeEntrada'

function token(corpo: object): string {
  const b64 = (o: object) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  return `${b64({ alg: 'HS256' })}.${b64(corpo)}.assinatura`
}
const tokenMae = token({ sub: '1', email: 'Mãe@Exemplo.com' })

describe('lerLinkDeEntrada', () => {
  it('convite válido guarda o e-mail do link', () => {
    expect(lerLinkDeEntrada(`#access_token=${tokenMae}&expires_in=3600&refresh_token=r&token_type=bearer&type=invite`)).toEqual({
      tipo: 'senha',
      email: 'mãe@exemplo.com',
    })
  })
  it('recuperação válida também', () => {
    expect(lerLinkDeEntrada(`#access_token=${tokenMae}&type=recovery`)).toEqual({ tipo: 'senha', email: 'mãe@exemplo.com' })
  })
  it('link vencido ou já usado é erro', () => {
    expect(lerLinkDeEntrada('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')).toEqual({
      tipo: 'erro',
    })
  })
  it('token ilegível é erro', () => {
    expect(lerLinkDeEntrada('#access_token=lixo&type=invite')).toEqual({ tipo: 'erro' })
    expect(lerLinkDeEntrada(`#access_token=${token({ sub: '1' })}&type=invite`)).toEqual({ tipo: 'erro' })
  })
  it('sem link, ou token de outro tipo', () => {
    expect(lerLinkDeEntrada('')).toBeNull()
    expect(lerLinkDeEntrada('#qualquer-coisa')).toBeNull()
    expect(lerLinkDeEntrada(`#access_token=${tokenMae}&type=signup`)).toBeNull()
  })
})

describe('linkValePara', () => {
  const link = { tipo: 'senha' as const, email: 'mae@exemplo.com' }
  it('vale para a conta do link, sem diferenciar maiúsculas', () => {
    expect(linkValePara(link, 'Mae@Exemplo.com')).toBe(true)
  })
  it('não vale para outra conta logada (link que falhou ao abrir)', () => {
    expect(linkValePara(link, 'dono@exemplo.com')).toBe(false)
  })
  it('não vale sem sessão, com erro ou sem link', () => {
    expect(linkValePara(link, null)).toBe(false)
    expect(linkValePara({ tipo: 'erro' }, 'mae@exemplo.com')).toBe(false)
    expect(linkValePara(null, 'mae@exemplo.com')).toBe(false)
  })
})
