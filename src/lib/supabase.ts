import { createClient } from '@supabase/supabase-js'
import { lerLinkDeEntrada } from './linkDeEntrada'

// Lido antes de o cliente consumir e limpar o endereço. Diz se esta abertura do app
// veio de um link de convite/recuperação válido, de um link vencido, ou de nenhum.
export const linkDeEntrada = lerLinkDeEntrada(window.location.hash)

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)
