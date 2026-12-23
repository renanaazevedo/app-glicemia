import type { Momento, Refeicao } from '../tipos'

export const ROTULO_MOMENTO: Record<Momento, string> = {
  antes: 'Antes da refeição',
  depois: 'Depois da refeição',
  outro: 'Outro momento',
}

export const ROTULO_REFEICAO: Record<Refeicao, string> = {
  cafe: 'Café da manhã',
  almoco: 'Almoço',
  jantar: 'Jantar',
  lanche: 'Lanche',
}
