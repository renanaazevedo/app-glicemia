export interface DepsConvite {
  emailDono(): Promise<string>
  existeResponsavel(email: string): Promise<boolean>
  salvarResponsavel(email: string): Promise<void>
  removerResponsavel(email: string): Promise<void>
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

// Deixa rastro nos logs da função sem despejar o objeto inteiro do erro.
function registrar(e: unknown) {
  const info = e as { name?: string; message?: string; status?: number } | null
  console.error('convidar-responsavel falhou:', {
    nome: info?.name,
    mensagem: info?.message ?? String(e),
    status: info?.status,
  })
}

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

    const jaEra = await deps.existeResponsavel(email)
    await deps.salvarResponsavel(email)
    try {
      const resultado = await deps.convidarNovoUsuario(email)
      if (resultado === 'ja_existe') await deps.enviarLinkDeAcesso(email)
    } catch (e) {
      // Convite que não saiu não pode deixar acesso liberado (só para quem não era responsável antes).
      if (!jaEra) {
        try {
          await deps.removerResponsavel(email)
        } catch (e2) {
          registrar(e2)
        }
      }
      throw e
    }
    return { status: 200, corpo: { ok: true } }
  } catch (e) {
    registrar(e)
    return erro(500, 'Não foi possível enviar o convite. Tente de novo.')
  }
}
