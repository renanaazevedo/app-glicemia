import type { NomesInsulina } from '../tipos'
import { supabase } from './supabase'

export async function obterNomesInsulina(): Promise<NomesInsulina> {
  const { data, error } = await supabase
    .from('app_config')
    .select('nome_insulina_1, nome_insulina_2')
    .eq('id', 1)
    .single()
  if (error) throw new Error(error.message)
  return { 1: data.nome_insulina_1, 2: data.nome_insulina_2 }
}

export async function salvarNomesInsulina(n: NomesInsulina): Promise<void> {
  const { data, error } = await supabase
    .from('app_config')
    .update({ nome_insulina_1: n[1], nome_insulina_2: n[2] })
    .eq('id', 1)
    .select('id')
  if (error) throw new Error(error.message)
  if (!data || data.length === 0) throw new Error('Ajustes não encontrados.')
}
