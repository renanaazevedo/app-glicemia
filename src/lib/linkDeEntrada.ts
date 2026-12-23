export type LinkDeEntrada = 'senha' | 'erro' | null

/** Lê o que o link do e-mail (convite ou "Esqueci minha senha") deixou no endereço. */
export function lerLinkDeEntrada(hash: string): LinkDeEntrada {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  if (p.has('error') || p.has('error_code')) return 'erro'
  const tipo = p.get('type')
  if (p.has('access_token') && (tipo === 'invite' || tipo === 'recovery')) return 'senha'
  return null
}
