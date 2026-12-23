export type Momento = 'antes' | 'depois' | 'outro'
export type Refeicao = 'cafe' | 'almoco' | 'jantar' | 'lanche'
export type TipoInsulina = 1 | 2
export type Papel = 'dono' | 'responsavel'

export interface Registro {
  id: string
  medidoEm: string            // ISO 8601 (UTC)
  glicemiaMgdl: number | null
  momento: Momento | null
  refeicao: Refeicao | null
  insulinaUnidades: number | null
  insulinaTipo: TipoInsulina | null
}
export type NovoRegistro = Omit<Registro, 'id'>
export type NomesInsulina = { 1: string; 2: string }
