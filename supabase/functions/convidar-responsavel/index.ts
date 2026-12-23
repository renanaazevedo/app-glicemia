import { createClient } from 'npm:@supabase/supabase-js@2'
import { convidar, type DepsConvite } from './convidar.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json(405, { ok: false, erro: 'Método não permitido.' })

  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  // Sem o segredo SITE_URL (como no computador), usa o endereço de onde o app chamou.
  const siteUrl = Deno.env.get('SITE_URL') ?? req.headers.get('origin') ?? undefined
  let paginaCriarSenha: string | undefined
  try {
    paginaCriarSenha = siteUrl ? new URL('/criar-senha', siteUrl).toString() : undefined
  } catch {
    console.error('convidar-responsavel: SITE_URL inválida:', siteUrl)
  }
  if (!paginaCriarSenha) {
    console.warn('convidar-responsavel: sem SITE_URL nem Origin; o link do e-mail vai para a Site URL, sem a tela de criar senha.')
  }

  const clienteChamador = createClient(url, anonKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data } = await clienteChamador.auth.getUser()
  const emailChamador = data.user?.email ?? null

  let emailBruto = ''
  try {
    const corpo = await req.json()
    if (typeof corpo?.email === 'string') emailBruto = corpo.email
  } catch {
    // corpo inválido: segue com e-mail vazio e cai na validação
  }

  const admin = createClient(url, serviceKey)
  const deps: DepsConvite = {
    async emailDono() {
      const { data, error } = await admin.from('app_config').select('email_dono').single()
      if (error) throw error
      return data.email_dono
    },
    async existeResponsavel(email) {
      const { data, error } = await admin.from('responsaveis').select('email').eq('email', email).maybeSingle()
      if (error) throw error
      return data !== null
    },
    async removerResponsavel(email) {
      const { error } = await admin.from('responsaveis').delete().eq('email', email)
      if (error) throw error
    },
    async salvarResponsavel(email) {
      const { error } = await admin.from('responsaveis').upsert({ email })
      if (error) throw error
    },
    async convidarNovoUsuario(email) {
      const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: paginaCriarSenha })
      if (!error) return 'enviado'
      if (error.status === 422) return 'ja_existe'
      throw error
    },
    async enviarLinkDeSenha(email) {
      const anon = createClient(url, anonKey)
      const { error } = await anon.auth.resetPasswordForEmail(email, { redirectTo: paginaCriarSenha })
      if (error) throw error
    },
  }

  const { status, corpo } = await convidar(deps, emailChamador, emailBruto)
  return json(status, corpo)
})
