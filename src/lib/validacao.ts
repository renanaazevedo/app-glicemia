import type { Momento, NovoRegistro, Refeicao, TipoInsulina } from '../tipos'

export interface FormularioRegistro {
  medidoEm: string // valor de <input type="datetime-local">, 'YYYY-MM-DDTHH:mm', hora local
  glicemia: string
  momento: Momento | ''
  refeicao: Refeicao | ''
  insulinaUnidades: string
  insulinaTipo: '1' | '2' | ''
}

export type ErrosRegistro = Partial<Record<keyof FormularioRegistro | 'form', string>>

const TOLERANCIA_FUTURO_MS = 5 * 60 * 1000

export function parseNumeroBR(texto: string): number | null {
  const t = texto.trim()
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return null
  return Number(t.replace(',', '.'))
}

function umaCasaDecimal(n: number): boolean {
  const x = n * 10
  return Math.abs(x - Math.round(x)) < 1e-9
}

export function validarRegistro(
  f: FormularioRegistro,
  agora: Date,
): { ok: true; registro: NovoRegistro } | { ok: false; erros: ErrosRegistro } {
  const temGlicemia = f.glicemia.trim() !== ''
  const temDose = f.insulinaUnidades.trim() !== ''

  if (!temGlicemia && !temDose) {
    return { ok: false, erros: { form: 'Informe a glicemia, a insulina ou as duas.' } }
  }

  const erros: ErrosRegistro = {}
  let medidoEm = ''

  const data = f.medidoEm ? new Date(f.medidoEm) : null
  if (!data || Number.isNaN(data.getTime())) {
    erros.medidoEm = 'Informe a data e a hora.'
  } else if (data.getTime() > agora.getTime() + TOLERANCIA_FUTURO_MS) {
    erros.medidoEm = 'A data e a hora não podem estar no futuro.'
  } else {
    medidoEm = data.toISOString()
  }

  let glicemiaMgdl: number | null = null
  if (temGlicemia) {
    const g = parseNumeroBR(f.glicemia)
    if (g === null || !Number.isInteger(g) || g < 20 || g > 600) {
      erros.glicemia = 'A glicemia deve ser um número inteiro entre 20 e 600 mg/dL.'
    } else {
      glicemiaMgdl = g
    }
    if (!f.momento) {
      erros.momento = 'Diga se a medição foi antes ou depois da refeição, ou em outro momento.'
    }
  }

  let insulinaUnidades: number | null = null
  let insulinaTipo: TipoInsulina | null = null
  if (temDose) {
    const d = parseNumeroBR(f.insulinaUnidades)
    if (d === null || d <= 0 || d > 100 || !umaCasaDecimal(d)) {
      erros.insulinaUnidades =
        'A dose deve ser maior que 0 e no máximo 100 unidades, com até uma casa decimal.'
    } else {
      insulinaUnidades = d
    }
    if (f.insulinaTipo === '') {
      erros.insulinaTipo = 'Escolha o tipo de insulina.'
    } else {
      insulinaTipo = Number(f.insulinaTipo) as TipoInsulina
    }
  }

  if (Object.keys(erros).length > 0) return { ok: false, erros }

  const momento = f.momento || null
  const refeicao = momento === 'antes' || momento === 'depois' ? f.refeicao || null : null

  return {
    ok: true,
    registro: { medidoEm, glicemiaMgdl, momento, refeicao, insulinaUnidades, insulinaTipo },
  }
}

export const TAMANHO_MINIMO_SENHA = 8

/** Devolve a mensagem de erro, ou null quando a senha serve. */
export function validarSenha(senha: string, repetida: string): string | null {
  if (senha.length < TAMANHO_MINIMO_SENHA) {
    return `A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`
  }
  if (senha !== repetida) return 'As senhas não são iguais.'
  return null
}
