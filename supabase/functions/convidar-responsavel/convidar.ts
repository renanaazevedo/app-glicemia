export interface DepsConvite {
  emailDono(): Promise<string>
  salvarResponsavel(email: string): Promise<void>
  convidarNovoUsuario(email: string): Promise<'enviado' | 'ja_existe'>
  enviarLinkDeAcesso(email: string): Promise<void>
}

interface Resposta {
  status: number
  corpo: { ok: boolean; erro?: string }
}

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const erro = (status: number, mensagem: string): Resposta => ({
  status,
  corpo: { ok: false, erro: mensagem },
})

export async function convidar(
  deps: DepsConvite,
  emailChamador: string | null,
  emailBruto: string,
): Promise<Resposta> {
  try {
    const dono = (await deps.emailDono()).toLowerCase()
    if (!emailChamador || emailChamador.toLowerCase() !== dono) {
      return erro(403, 'Só a pessoa dona da conta pode convidar.')
    }

    const email = emailBruto.trim().toLowerCase()
    if (!FORMATO_EMAIL.test(email)) return erro(400, 'E-mail inválido.')
    if (email === dono) return erro(400, 'Esse e-mail já é o da conta principal.')

    await deps.salvarResponsavel(email)
    const resultado = await deps.convidarNovoUsuario(email)
    if (resultado === 'ja_existe') await deps.enviarLinkDeAcesso(email)
    return { status: 200, corpo: { ok: true } }
  } catch {
    return erro(500, 'Não foi possível enviar o convite. Tente de novo.')
  }
}
