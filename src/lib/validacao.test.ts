import { describe, expect, test } from 'vitest'
import { parseNumeroBR, validarRegistro, validarSenha, type FormularioRegistro } from './validacao'

const agora = new Date('2026-12-21T12:00:00-03:00')
const base: FormularioRegistro = {
  medidoEm: '2026-12-21T08:15',
  glicemia: '112',
  momento: 'antes',
  refeicao: 'cafe',
  insulinaUnidades: '',
  insulinaTipo: '',
}

describe('validacao', () => {
  test('parseNumeroBR aceita vírgula e ponto', () => {
    expect(parseNumeroBR('1,5')).toBe(1.5)
    expect(parseNumeroBR(' 1.5 ')).toBe(1.5)
    expect(parseNumeroBR('112')).toBe(112)
    expect(parseNumeroBR('')).toBeNull()
    expect(parseNumeroBR('abc')).toBeNull()
    expect(parseNumeroBR('1,5,2')).toBeNull()
  })
  test('registro só com glicemia', () => {
    const r = validarRegistro(base, agora)
    expect(r).toEqual({ ok: true, registro: {
      medidoEm: new Date('2026-12-21T08:15').toISOString(), glicemiaMgdl: 112,
      momento: 'antes', refeicao: 'cafe', insulinaUnidades: null, insulinaTipo: null } })
  })
  test('dose com vírgula', () => {
    const r = validarRegistro({ ...base, insulinaUnidades: '1,5', insulinaTipo: '2' }, agora)
    expect(r.ok && r.registro.insulinaUnidades).toBe(1.5)
    expect(r.ok && r.registro.insulinaTipo).toBe(2)
  })
  test('só insulina, sem glicemia nem momento', () => {
    const r = validarRegistro({ ...base, glicemia: '', momento: '', refeicao: '', insulinaUnidades: '20', insulinaTipo: '2' }, agora)
    expect(r.ok).toBe(true)
  })
  test('só insulina mantém momento e refeição informados', () => {
    const r = validarRegistro({ ...base, glicemia: '', insulinaUnidades: '4', insulinaTipo: '1' }, agora)
    expect(r.ok && r.registro).toMatchObject({ glicemiaMgdl: null, momento: 'antes', refeicao: 'cafe' })
  })
  test('limite de 5 minutos no futuro é aceito', () => {
    expect(validarRegistro({ ...base, medidoEm: '2026-12-21T12:05' }, agora).ok).toBe(true)
  })
  test('data malformada pede a data e a hora', () => {
    const r = validarRegistro({ ...base, medidoEm: 'abc' }, agora)
    expect(!r.ok && r.erros.medidoEm).toBe('Informe a data e a hora.')
  })
  test('formulário vazio', () => {
    expect(validarRegistro({ ...base, glicemia: '', insulinaUnidades: '' }, agora))
      .toEqual({ ok: false, erros: { form: 'Informe a glicemia, a insulina ou as duas.' } })
  })
  test.each(['19', '601', '1120', '112,5'])('glicemia inválida %s', (g) => {
    const r = validarRegistro({ ...base, glicemia: g }, agora)
    expect(!r.ok && r.erros.glicemia).toBe('A glicemia deve ser um número inteiro entre 20 e 600 mg/dL.')
  })
  test('glicemia sem momento', () => {
    const r = validarRegistro({ ...base, momento: '', refeicao: '' }, agora)
    expect(!r.ok && r.erros.momento).toBe('Diga se a medição foi antes ou depois da refeição, ou em outro momento.')
  })
  test('momento "outro" descarta a refeição', () => {
    const r = validarRegistro({ ...base, momento: 'outro', refeicao: 'cafe' }, agora)
    expect(r.ok && r.registro.refeicao).toBeNull()
  })
  test.each(['0', '100,5', '1,25', '-2'])('dose inválida %s', (d) => {
    const r = validarRegistro({ ...base, insulinaUnidades: d, insulinaTipo: '1' }, agora)
    expect(!r.ok && r.erros.insulinaUnidades).toBe('A dose deve ser maior que 0 e no máximo 100 unidades, com até uma casa decimal.')
  })
  test('dose sem tipo', () => {
    const r = validarRegistro({ ...base, insulinaUnidades: '10' }, agora)
    expect(!r.ok && r.erros.insulinaTipo).toBe('Escolha o tipo de insulina.')
  })
  test('data vazia e data no futuro', () => {
    const vazio = validarRegistro({ ...base, medidoEm: '' }, agora)
    expect(!vazio.ok && vazio.erros.medidoEm).toBe('Informe a data e a hora.')
    const futuro = validarRegistro({ ...base, medidoEm: '2026-12-21T12:06' }, agora)
    expect(!futuro.ok && futuro.erros.medidoEm).toBe('A data e a hora não podem estar no futuro.')
    expect(validarRegistro({ ...base, medidoEm: '2026-12-21T12:04' }, agora).ok).toBe(true) // tolerância de 5 min
  })
})

describe('validarSenha', () => {
  test('aceita senha de 8 caracteres ou mais repetida igual', () => {
    expect(validarSenha('12345678', '12345678')).toBeNull()
    expect(validarSenha('uma senha longa', 'uma senha longa')).toBeNull()
  })
  test('recusa senha curta', () => {
    expect(validarSenha('1234567', '1234567')).toBe('A senha precisa ter pelo menos 8 caracteres.')
  })
  test('recusa quando a repetição é diferente', () => {
    expect(validarSenha('12345678', '12345679')).toBe('As senhas não são iguais.')
  })
})
