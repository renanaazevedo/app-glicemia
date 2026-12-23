import { describe, expect, it } from 'vitest'
import { lerLinkDeEntrada } from './linkDeEntrada'

describe('lerLinkDeEntrada', () => {
  it('convite válido permite criar senha', () => {
    expect(lerLinkDeEntrada('#access_token=abc&expires_in=3600&refresh_token=r&token_type=bearer&type=invite')).toBe('senha')
  })
  it('recuperação válida permite criar senha', () => {
    expect(lerLinkDeEntrada('#access_token=abc&refresh_token=r&type=recovery')).toBe('senha')
  })
  it('link vencido ou já usado é erro', () => {
    expect(lerLinkDeEntrada('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')).toBe('erro')
  })
  it('sem link no endereço', () => {
    expect(lerLinkDeEntrada('')).toBeNull()
    expect(lerLinkDeEntrada('#qualquer-coisa')).toBeNull()
  })
  it('token de outro tipo não permite criar senha', () => {
    expect(lerLinkDeEntrada('#access_token=abc&type=signup')).toBeNull()
  })
})
