import type { Momento, NovoRegistro, Refeicao, Registro, TipoInsulina } from '../tipos'
import { supabase } from './supabase'

interface Linha {
  id: string
  medido_em: string
  glicemia_mgdl: number | null
  momento: Momento | null
  refeicao: Refeicao | null
  insulina_unidades: number | string | null
  insulina_tipo: TipoInsulina | null
}

const COLUNAS = 'id, medido_em, glicemia_mgdl, momento, refeicao, insulina_unidades, insulina_tipo'

function dolinha(l: Linha): Registro {
  return {
    id: l.id,
    medidoEm: l.medido_em,
    glicemiaMgdl: l.glicemia_mgdl,
    momento: l.momento,
    refeicao: l.refeicao,
    insulinaUnidades: l.insulina_unidades === null ? null : Number(l.insulina_unidades),
    insulinaTipo: l.insulina_tipo,
  }
}

function paraLinha(r: NovoRegistro) {
  return {
    medido_em: r.medidoEm,
    glicemia_mgdl: r.glicemiaMgdl,
    momento: r.momento,
    refeicao: r.refeicao,
    insulina_unidades: r.insulinaUnidades,
    insulina_tipo: r.insulinaTipo,
  }
}

export async function listarRegistros(inicio: Date, fim: Date): Promise<Registro[]> {
  const { data, error } = await supabase
    .from('registros')
    .select(COLUNAS)
    .gte('medido_em', inicio.toISOString())
    .lt('medido_em', fim.toISOString())
    .order('medido_em', { ascending: true })
  if (error) throw new Error(error.message)
  return (data as Linha[]).map(dolinha)
}

export async function obterRegistro(id: string): Promise<Registro | null> {
  const { data, error } = await supabase.from('registros').select(COLUNAS).eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? dolinha(data as Linha) : null
}

export async function criarRegistro(r: NovoRegistro): Promise<void> {
  const { error } = await supabase.from('registros').insert(paraLinha(r))
  if (error) throw new Error(error.message)
}

export async function atualizarRegistro(id: string, r: NovoRegistro): Promise<void> {
  const { data, error } = await supabase.from('registros').update(paraLinha(r)).eq('id', id).select('id')
  if (error) throw new Error(error.message)
  if (!data || data.length === 0) throw new Error('Registro não encontrado.')
}

export async function apagarRegistro(id: string): Promise<void> {
  const { data, error } = await supabase.from('registros').delete().eq('id', id).select('id')
  if (error) throw new Error(error.message)
  if (!data || data.length === 0) throw new Error('Registro não encontrado.')
}
