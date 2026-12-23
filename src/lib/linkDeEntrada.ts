export type LinkDeEntrada = { tipo: 'senha'; email: string } | { tipo: 'erro' } | null

function emailDoToken(token: string): string | null {
  try {
    const parte = token.split('.')[1]
    if (!parte) return null
    const base64 = parte.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(parte.length / 4) * 4, '=')
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const corpo = JSON.parse(new TextDecoder().decode(bytes)) as { email?: unknown }
    return typeof corpo.email === 'string' && corpo.email ? corpo.email.toLowerCase() : null
  } catch {
    return null
  }
}

/**
 * Lê o que o link do e-mail (convite ou "Esqueci minha senha") deixou no endereço.
 * Guarda o e-mail do link: a tela de criar senha só vale para essa conta.
 */
export function lerLinkDeEntrada(hash: string): LinkDeEntrada {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  if (p.has('error') || p.has('error_code')) return { tipo: 'erro' }
  const tipo = p.get('type')
  const token = p.get('access_token')
  if (!token || (tipo !== 'invite' && tipo !== 'recovery')) return null
  const email = emailDoToken(token)
  return email ? { tipo: 'senha', email } : { tipo: 'erro' }
}

/** O formulário de criar senha só aparece para a conta que o link abriu. */
export function linkValePara(link: LinkDeEntrada, emailDaSessao: string | null): boolean {
  return link?.tipo === 'senha' && emailDaSessao !== null && link.email === emailDaSessao.toLowerCase()
}
