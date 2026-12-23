import { supabase } from './supabase'

const ERRO_CONVITE = 'Não foi possível enviar o convite. Tente de novo.'

export interface Responsavel {
  email: string
  convidadoEm: string
}

export async function listarResponsaveis(): Promise<Responsavel[]> {
  const { data, error } = await supabase
    .from('responsaveis')
    .select('email, convidado_em')
    .order('convidado_em', { ascending: false })
  if (error) throw new Error(error.message)
  return (data as Array<{ email: string; convidado_em: string }>).map((l) => ({
    email: l.email,
    convidadoEm: l.convidado_em,
  }))
}

export async function convidarResponsavel(email: string): Promise<void> {
  const { error } = await supabase.functions.invoke('convidar-responsavel', { body: { email } })
  if (!error) return
  let mensagem: string | undefined
  try {
    const corpo = await (error as { context?: Response }).context?.json()
    if (corpo && typeof corpo.erro === 'string' && corpo.erro) mensagem = corpo.erro
  } catch {
    // corpo ilegível: cai na mensagem padrão
  }
  throw new Error(mensagem ?? ERRO_CONVITE)
}

export async function revogarResponsavel(email: string): Promise<void> {
  const { data, error } = await supabase.from('responsaveis').delete().eq('email', email).select('email')
  if (error) throw new Error(error.message)
  if (!data || data.length === 0) throw new Error('Acesso não encontrado.')
}
