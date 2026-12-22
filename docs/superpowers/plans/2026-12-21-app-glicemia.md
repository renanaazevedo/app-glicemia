# App de Glicemia: Plano de Implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIO: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para implementar este plano tarefa por tarefa. Os passos usam checkbox (`- [ ]`) para acompanhamento.

**Objetivo:** Construir um app web responsivo em que uma pessoa com diabetes registra a glicemia e as doses de insulina, e convida responsáveis por e-mail para consultar o histórico e os gráficos, somente leitura.

**Arquitetura:** SPA em React servida de graça pelo Cloudflare Pages. Os dados ficam no Supabase (plano gratuito: Postgres, Auth por link mágico e Edge Functions). Toda a regra de acesso fica no banco, em Row Level Security (RLS). O front só esconde o que o papel não pode usar. A única lógica no servidor é uma Edge Function que envia o convite, porque esse envio exige a chave de serviço.

**Tecnologias:** Vite + React 18 + TypeScript, React Router 6, Tailwind CSS 3, Recharts, date-fns (locale `ptBR`), `@supabase/supabase-js` v2, Vitest + Testing Library, Supabase CLI como devDependency (`npx supabase`), pgTAP via `supabase test db`.

**Spec:** `premissas-app-glicemia.md` (raiz do projeto)

## Restrições globais

- Idioma da interface: português do Brasil. Todos os textos visíveis, inclusive os e-mails do Supabase.
- Custo mensal zero: apenas planos gratuitos do Supabase e do Cloudflare Pages. Nenhuma dependência paga.
- Uma única pessoa com diabetes (o "dono"), identificada por `app_config.email_dono`.
- Responsáveis: leitura de histórico e gráficos apenas. Não registram, não editam, não veem a lista de responsáveis nem as configurações.
- O app nunca calcula nem sugere dose. Não há alertas nem exportação. Não há modo offline.
- Glicemia em mg/dL, número inteiro de 20 a 600 **(decisão do plano: é a faixa típica dos glicosímetros)**.
- Insulina em unidades, maior que 0 e no máximo 100, com até 1 casa decimal **(decisão do plano)**.
- Os números aceitam vírgula ou ponto como separador decimal.
- Responsivo de 320px até desktop, sem rolagem horizontal. Alvos de toque com pelo menos 44px. Campos com fonte de pelo menos 16px, para o iOS não dar zoom.
- Datas exibidas no fuso do navegador. A semana começa no domingo.
- Login apenas por link mágico (sem senha). Cadastro público desativado: só entra quem for convidado.
- Pré-requisitos locais: Node 24 (já instalado), Docker rodando (para `supabase start`). Supabase CLI via `npx supabase`. Nada de Deno: a lógica da Edge Function é testada com Vitest.

## Foco de revisão

1. **Responsável removido com sessão ainda aberta** deve deixar de ver os dados na hora. Coberto pelo RLS consultando `responsaveis` a cada query (teste na Tarefa 2).
2. **Registro perto da meia-noite** deve cair no dia local certo nos agrupamentos e filtros, não no dia UTC (teste na Tarefa 4).
3. **Dose digitada com vírgula** ("1,5") deve virar 1,5 unidades, e não ser rejeitada nem virar 15 (teste na Tarefa 1).
4. **Erro de digitação na glicemia** (ex.: 1120 em vez de 112) deve ser recusado com mensagem clara, no form e no banco (testes nas Tarefas 1 e 2).
5. **Responsável que abre `/registrar` direto pela URL** deve ser redirecionado para `/historico`. O banco já recusaria a escrita, mas o form não deve aparecer (teste na Tarefa 5).

---

## Estrutura de arquivos

```
package.json, vite.config.ts, tailwind.config.js, postcss.config.js, tsconfig.json, index.html, .env.example, .gitignore
src/
  main.tsx                      entrada, monta <App/>
  App.tsx                       rotas
  index.css                     Tailwind
  tipos.ts                      Registro, NovoRegistro, Momento, Refeicao, TipoInsulina, Papel
  lib/validacao.ts              parseNumeroBR, validarRegistro, FormularioRegistro
  lib/periodo.ts                Escala, intervaloDoPeriodo, deslocarPeriodo, rotuloDoPeriodo, somarInsulinaPorDia
  lib/supabase.ts               cliente Supabase
  lib/registros.ts              CRUD de registros
  lib/config.ts                 nomes dos tipos de insulina
  lib/responsaveis.ts           listar, convidar, revogar
  lib/sessao.tsx                SessaoProvider, useSessao
  lib/rotulos.ts                textos de Momento e Refeicao
  componentes/Layout.tsx        navegação (abas embaixo no celular, barra no topo em md+)
  componentes/Guardas.tsx       Autenticado, SoDono
  componentes/SeletorPeriodo.tsx
  componentes/GraficoGlicemia.tsx
  componentes/GraficoInsulina.tsx
  paginas/Entrar.tsx
  paginas/SemAcesso.tsx
  paginas/Registrar.tsx
  paginas/Historico.tsx
  paginas/Graficos.tsx
  paginas/Responsaveis.tsx
  paginas/Configuracoes.tsx
  **/*.test.ts(x)               ao lado do arquivo testado
supabase/
  config.toml                   gerado por `npx supabase init`
  migrations/20261221000000_esquema.sql
  tests/acesso.test.sql         pgTAP
  functions/convidar-responsavel/convidar.ts       lógica pura (sem imports)
  functions/convidar-responsavel/convidar.test.ts  Vitest
  functions/convidar-responsavel/index.ts          Deno.serve + clientes Supabase
```

## Tipos compartilhados (`src/tipos.ts`, criado na Tarefa 1)

```ts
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
```

---

### Tarefa 1: Projeto base e validação do registro

**Arquivos:**
- Criar: projeto Vite (arquivos de raiz listados acima), `src/tipos.ts`, `src/lib/validacao.ts`
- Teste: `src/lib/validacao.test.ts`

**Interfaces:**
- Produz:
  ```ts
  export interface FormularioRegistro {
    medidoEm: string            // valor de <input type="datetime-local">, 'YYYY-MM-DDTHH:mm', hora local
    glicemia: string
    momento: Momento | ''
    refeicao: Refeicao | ''
    insulinaUnidades: string
    insulinaTipo: '1' | '2' | ''
  }
  export type ErrosRegistro = Partial<Record<keyof FormularioRegistro | 'form', string>>
  export function parseNumeroBR(texto: string): number | null
  export function validarRegistro(f: FormularioRegistro, agora: Date):
    { ok: true; registro: NovoRegistro } | { ok: false; erros: ErrosRegistro }
  ```

- [ ] **Passo 1: Criar o projeto**

```bash
cd /Users/renanazevedo/Projects/claude-code-projeto
git init
npm create vite@latest . -- --template react-ts   # aceitar manter o arquivo existente
npm i react-router-dom @supabase/supabase-js recharts date-fns
npm i -D tailwindcss@3 postcss autoprefixer vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom supabase
npx tailwindcss init -p
npx supabase init
```

Configurar: `vite.config.ts` com `test: { environment: 'jsdom', setupFiles: ['src/testes-setup.ts'], include: ['src/**/*.test.{ts,tsx}', 'supabase/functions/**/*.test.ts'] }`; `src/testes-setup.ts` importa `@testing-library/jest-dom/vitest`; scripts no `package.json`: `"test": "TZ=America/Sao_Paulo vitest run"`, `"test:db": "supabase test db"`. Em `index.html`: `lang="pt-BR"`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, título "Glicemia". `.env.example` com `VITE_SUPABASE_URL=` e `VITE_SUPABASE_ANON_KEY=`. Incluir `.env` no `.gitignore`. Remover o conteúdo demo do Vite.

- [ ] **Passo 2: Escrever os testes que falham** em `src/lib/validacao.test.ts`, com `agora = new Date('2026-12-21T12:00:00-03:00')` e base válida `{ medidoEm: '2026-12-21T08:15', glicemia: '112', momento: 'antes', refeicao: 'cafe', insulinaUnidades: '', insulinaTipo: '' }`:

```ts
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
```

- [ ] **Passo 3: Rodar e ver falhar.** `npm test -- src/lib/validacao.test.ts`. Esperado: FAIL (módulo não existe).

- [ ] **Passo 4: Implementar `parseNumeroBR` e `validarRegistro` em `src/lib/validacao.ts`.** `parseNumeroBR` aceita só `^-?\d+([.,]\d+)?$` depois do `trim`. `medidoEm` vira ISO com `new Date(f.medidoEm).toISOString()`, que interpreta como hora local. Todos os erros de campo são acumulados. O erro `form` aparece sozinho quando glicemia e dose estão vazias. A refeição só é mantida quando o momento é `antes` ou `depois`.

- [ ] **Passo 5: Rodar e ver passar.** `npm test`. Esperado: PASS.

- [ ] **Passo 6: Commit.** `git add -A && git commit -m "feat: projeto base e validação do registro"`

---

### Tarefa 2: Banco, regras de acesso e testes de RLS

**Arquivos:**
- Criar: `supabase/migrations/20261221000000_esquema.sql`
- Teste: `supabase/tests/acesso.test.sql`

**Interfaces:**
- Produz: as tabelas `app_config`, `responsaveis` e `registros`; as funções SQL `e_dono()`, `e_responsavel()` e `meu_papel() returns text` ('dono' | 'responsavel' | null), que podem ser chamadas por RPC.

- [ ] **Passo 1: Escrever o teste pgTAP que falha** em `supabase/tests/acesso.test.sql`. Ele roda dentro de `begin; … rollback;`, começa com `create extension if not exists pgtap with schema extensions;` (o pgTAP fica só nos testes, fora da migração), insere `app_config (email_dono) values ('dono@exemplo.com')` e `responsaveis (email) values ('mae@exemplo.com')`, e troca de identidade com `set local role authenticated; set local request.jwt.claims = '{"email":"<email>"}';`. Asserções:
  - dono: `insert` de registro válido passa (`lives_ok`); `update` e `delete` afetam 1 linha; `meu_papel()` = `'dono'`.
  - responsável `mae@exemplo.com`: `select count(*) from registros` = 1; `insert` falha com `42501` (`throws_ok`); `update` e `delete` afetam 0 linhas; `select` em `responsaveis` retorna 0 linhas; `insert` em `responsaveis` falha com `42501`; `update app_config` afeta 0 linhas; `meu_papel()` = `'responsavel'`.
  - JWT com `"Mae@Exemplo.com"` (maiúsculas) também é reconhecido como responsável.
  - **revogação:** como dono, `delete from responsaveis where email = 'mae@exemplo.com'`; de novo como mãe, `select count(*) from registros` = 0 e `meu_papel()` é null.
  - estranho `x@exemplo.com`: 0 registros; `meu_papel()` é null.
  - restrições (como dono): glicemia 19 e 601 falham com `23514`; dose sem tipo falha com `23514`; registro sem glicemia e sem dose falha com `23514`; glicemia sem momento falha com `23514`; refeição com momento `outro` falha com `23514`.

- [ ] **Passo 2: Rodar e ver falhar.** `npx supabase start && npm run test:db`. Esperado: FAIL (tabelas não existem).

- [ ] **Passo 3: Escrever a migração.** Estas são decisões de segurança, então o texto do SQL fica fixado:

```sql
create table app_config (
  id smallint primary key default 1 check (id = 1),
  email_dono text not null check (email_dono = lower(email_dono)),
  nome_insulina_1 text not null default 'Insulina rápida' check (length(nome_insulina_1) between 1 and 40),
  nome_insulina_2 text not null default 'Insulina lenta'  check (length(nome_insulina_2) between 1 and 40)
);
create table responsaveis (
  email text primary key check (email = lower(email)),
  convidado_em timestamptz not null default now()
);
create table registros (
  id uuid primary key default gen_random_uuid(),
  medido_em timestamptz not null,
  glicemia_mgdl smallint check (glicemia_mgdl between 20 and 600),
  momento text check (momento in ('antes','depois','outro')),
  refeicao text check (refeicao in ('cafe','almoco','jantar','lanche')),
  insulina_unidades numeric(4,1) check (insulina_unidades > 0 and insulina_unidades <= 100),
  insulina_tipo smallint check (insulina_tipo in (1,2)),
  criado_em timestamptz not null default now(),
  check (glicemia_mgdl is not null or insulina_unidades is not null),
  check ((insulina_unidades is null) = (insulina_tipo is null)),
  check (glicemia_mgdl is null or momento is not null),
  check (refeicao is null or momento in ('antes','depois'))
);
create index registros_medido_em on registros (medido_em);

create function e_dono() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from app_config where email_dono = lower(auth.jwt()->>'email')) $$;
create function e_responsavel() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from responsaveis where email = lower(auth.jwt()->>'email')) $$;
create function meu_papel() returns text language sql stable security definer set search_path = public as
$$ select case when e_dono() then 'dono' when e_responsavel() then 'responsavel' end $$;

alter table app_config enable row level security;
alter table responsaveis enable row level security;
alter table registros enable row level security;

create policy ler_config on app_config for select to authenticated using (e_dono() or e_responsavel());
create policy editar_config on app_config for update to authenticated using (e_dono()) with check (e_dono());
create policy dono_responsaveis on responsaveis for all to authenticated using (e_dono()) with check (e_dono());
create policy ler_registros on registros for select to authenticated using (e_dono() or e_responsavel());
create policy criar_registros on registros for insert to authenticated with check (e_dono());
create policy editar_registros on registros for update to authenticated using (e_dono()) with check (e_dono());
create policy apagar_registros on registros for delete to authenticated using (e_dono());

revoke all on app_config, responsaveis, registros from anon;
revoke execute on function e_dono(), e_responsavel(), meu_papel() from anon, public;
grant execute on function e_dono(), e_responsavel(), meu_papel() to authenticated;
```

- [ ] **Passo 4: Aplicar e ver passar.** `npx supabase db reset && npm run test:db`. Esperado: todos os testes `ok`.

- [ ] **Passo 5: Commit.** `git add supabase && git commit -m "feat: esquema do banco e regras de acesso"`

---

### Tarefa 3: Edge Function de convite

**Arquivos:**
- Criar: `supabase/functions/convidar-responsavel/convidar.ts`, `supabase/functions/convidar-responsavel/index.ts`
- Teste: `supabase/functions/convidar-responsavel/convidar.test.ts`

**Interfaces:**
- Produz (`convidar.ts`, sem imports, para rodar em Deno e no Vitest):
  ```ts
  export interface DepsConvite {
    emailDono(): Promise<string>
    salvarResponsavel(email: string): Promise<void>          // upsert em responsaveis
    convidarNovoUsuario(email: string): Promise<'enviado' | 'ja_existe'>
    enviarLinkDeAcesso(email: string): Promise<void>
  }
  export async function convidar(deps: DepsConvite, emailChamador: string | null, emailBruto: string):
    Promise<{ status: number; corpo: { ok: boolean; erro?: string } }>
  ```
- Contrato HTTP: `POST /functions/v1/convidar-responsavel`, corpo `{ "email": string }`, header `Authorization: Bearer <jwt do usuário>`. Responde com `corpo` e `status`.

- [ ] **Passo 1: Escrever os testes que falham**, com dependências falsas que registram chamadas (dono = `dono@exemplo.com`):
  - chamador `mae@exemplo.com` → `{ status: 403, corpo: { ok: false, erro: 'Só a pessoa dona da conta pode convidar.' } }`; nenhuma dependência de escrita chamada.
  - chamador `null` → mesmo 403.
  - e-mail `'nao-e-email'` → `400`, `'E-mail inválido.'`
  - e-mail `'DONO@exemplo.com'` → `400`, `'Esse e-mail já é o da conta principal.'`
  - e-mail `'  Mae@Exemplo.com '` → `salvarResponsavel('mae@exemplo.com')` e depois `convidarNovoUsuario('mae@exemplo.com')`; retorno `{ status: 200, corpo: { ok: true } }`; `enviarLinkDeAcesso` não é chamado.
  - **reconvite depois de revogar:** `convidarNovoUsuario` retorna `'ja_existe'` → `enviarLinkDeAcesso('mae@exemplo.com')` é chamado; retorno 200.
  - `salvarResponsavel` lança erro → `500`, `'Não foi possível enviar o convite. Tente de novo.'`

- [ ] **Passo 2: Rodar e ver falhar.** `npm test -- supabase/functions`. Esperado: FAIL.

- [ ] **Passo 3: Implementar `convidar` em `convidar.ts`.** Normalizar com `trim().toLowerCase()` e validar com `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`. Comparar o chamador também em minúsculas.

- [ ] **Passo 4: Rodar e ver passar.** `npm test -- supabase/functions`. Esperado: PASS.

- [ ] **Passo 5: Implementar `index.ts`.** `Deno.serve` responde `OPTIONS` com headers CORS (`Access-Control-Allow-Origin: *`, `Access-Control-Allow-Headers: authorization, x-client-info, apikey, content-type`). Para descobrir o chamador, cria um cliente com `SUPABASE_ANON_KEY` e o header `Authorization` recebido e usa `auth.getUser()`. As dependências usam um cliente com `SUPABASE_SERVICE_ROLE_KEY`:
  - `emailDono`: `select email_dono from app_config`.
  - `salvarResponsavel`: `upsert` em `responsaveis`.
  - `convidarNovoUsuario`: `auth.admin.inviteUserByEmail(email, { redirectTo: Deno.env.get('SITE_URL') })`. Retorna `'ja_existe'` quando o erro tem `status === 422`.
  - `enviarLinkDeAcesso`: cliente anon, `auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: SITE_URL } })`.

  Import: `import { createClient } from 'npm:@supabase/supabase-js@2'`.

- [ ] **Passo 6: Testar manualmente em ambiente local.** Rodar `npx supabase functions serve convidar-responsavel --env-file supabase/.env.local` (com `SITE_URL=http://localhost:5173`). Em seguida, com o JWT de um dono local, fazer um `curl` com POST de `{"email":"mae@exemplo.com"}`. Esperado: `{"ok":true}`, e o e-mail aparece no Inbucket (`http://localhost:54324`).

- [ ] **Passo 7: Commit.** `git add supabase/functions && git commit -m "feat: função de convite de responsável"`

---

### Tarefa 4: Períodos e agregação

**Arquivos:**
- Criar: `src/lib/periodo.ts`
- Teste: `src/lib/periodo.test.ts`

**Interfaces:**
- Consome: `Registro` de `src/tipos.ts`.
- Produz:
  ```ts
  export type Escala = 'dia' | 'semana' | 'mes'
  export function intervaloDoPeriodo(escala: Escala, referencia: Date): { inicio: Date; fim: Date } // hora local, fim exclusivo
  export function deslocarPeriodo(escala: Escala, referencia: Date, passos: number): Date
  export function rotuloDoPeriodo(escala: Escala, referencia: Date): string
  export function somarInsulinaPorDia(registros: Registro[]): Array<{ dia: string; tipo1: number; tipo2: number }> // dia = 'yyyy-MM-dd' local, ordem crescente, só dias com dose
  ```

- [ ] **Passo 1: Escrever os testes que falham** (rodam com `TZ=America/Sao_Paulo`; `ref = new Date('2026-12-23T15:00:00-03:00')`, uma quarta-feira):
  - `intervaloDoPeriodo('dia', ref)` → `inicio` = `2026-12-23T00:00-03:00`, `fim` = `2026-12-24T00:00-03:00`
  - `'semana'` → `2026-12-20T00:00-03:00` (domingo) a `2026-12-27T00:00-03:00`
  - `'mes'` → `2026-12-01T00:00-03:00` a `2027-01-01T00:00-03:00`
  - `deslocarPeriodo('mes', ref, -1)` cai em novembro de 2026; `deslocarPeriodo('semana', ref, 1)` cai em 30/12/2026
  - `rotuloDoPeriodo`: `'dia'` → `'23/12/2026'`; `'semana'` → `'20/12 a 26/12/2026'`; `'mes'` → `'dezembro de 2026'`
  - **meia-noite:** registro com `medidoEm: '2026-12-22T02:30:00Z'` (23h30 do dia 21 local) e 10 u do tipo 1 → `somarInsulinaPorDia` devolve `[{ dia: '2026-12-21', tipo1: 10, tipo2: 0 }]`
  - soma: 4 u tipo 1 + 1,5 u tipo 1 + 20 u tipo 2 no mesmo dia → `{ tipo1: 5.5, tipo2: 20 }`; registros sem dose são ignorados

- [ ] **Passo 2: Rodar e ver falhar.** `npm test -- src/lib/periodo.test.ts`. Esperado: FAIL.

- [ ] **Passo 3: Implementar com date-fns.** Usar `startOfDay`, `startOfWeek({ weekStartsOn: 0 })`, `startOfMonth`, `addDays`, `addWeeks`, `addMonths`, e `format(..., { locale: ptBR })` para o rótulo. Arredondar as somas para 1 casa (`Math.round(x * 10) / 10`).

- [ ] **Passo 4: Rodar e ver passar.** `npm test`. Esperado: PASS.

- [ ] **Passo 5: Commit.** `git add src/lib/periodo* && git commit -m "feat: períodos e soma de insulina por dia"`

---

### Tarefa 5: Login, sessão, navegação e guardas de rota

**Arquivos:**
- Criar: `src/lib/supabase.ts`, `src/lib/sessao.tsx`, `src/componentes/Layout.tsx`, `src/componentes/Guardas.tsx`, `src/paginas/Entrar.tsx`, `src/paginas/SemAcesso.tsx`, `src/App.tsx`, `src/main.tsx`
- Teste: `src/componentes/Guardas.test.tsx`, `src/paginas/Entrar.test.tsx`

**Interfaces:**
- Produz:
  ```ts
  export const supabase: SupabaseClient   // createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
  export function SessaoProvider(props: { children: ReactNode }): JSX.Element
  export function useSessao(): { carregando: boolean; email: string | null; papel: Papel | null; sair(): Promise<void> }
  export function Autenticado(props: { children: ReactNode }): JSX.Element  // sem sessão → /entrar; sessão sem papel → <SemAcesso/>
  export function SoDono(props: { children: ReactNode }): JSX.Element      // responsável → /historico
  ```
- Rotas (`App.tsx`): `/entrar`; e, dentro de `<Autenticado><Layout/></Autenticado>`: `/` (dono → `/registrar`, responsável → `/historico`), `/registrar` e `/registrar/:id` (SoDono), `/historico`, `/graficos`, `/responsaveis` (SoDono), `/configuracoes` (SoDono). As páginas das próximas tarefas entram aqui como placeholders com o título de cada uma.

- [ ] **Passo 1: Escrever os testes que falham.** Usar `vi.mock('../lib/sessao')` para controlar `useSessao`, e `MemoryRouter`:
  - papel `responsavel` em `initialEntries={['/registrar']}` → aparece o placeholder de Histórico, não o de Registrar.
  - papel `responsavel` em `/responsaveis` → Histórico.
  - sem e-mail → página Entrar.
  - e-mail sem papel → texto `'Este e-mail não tem acesso. Peça um convite à pessoa dona da conta.'` e o botão `'Sair'`.
  - `Layout` como dono mostra os links `Registrar`, `Histórico`, `Gráficos`, `Responsáveis`, `Ajustes`; como responsável mostra só `Histórico` e `Gráficos`.
  - `Entrar`, com `supabase.auth.signInWithOtp` mockado: digitar o e-mail e clicar em `'Enviar link de acesso'` chama `signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: window.location.origin } })` e mostra `'Enviamos um link de acesso para o seu e-mail.'`. Se o mock retornar erro, mostra `'Não foi possível enviar o link. Confira o e-mail ou peça um convite.'`

- [ ] **Passo 2: Rodar e ver falhar.** `npm test`. Esperado: FAIL.

- [ ] **Passo 3: Implementar.** `SessaoProvider` escuta `supabase.auth.onAuthStateChange` e, a cada sessão nova, chama `supabase.rpc('meu_papel')`. `Layout`: barra fixa embaixo com ícone e texto abaixo de `md`, barra no topo a partir de `md`; conteúdo com `max-w-3xl mx-auto px-4`; botão `Sair` no topo.

- [ ] **Passo 4: Rodar e ver passar.** `npm test`. Esperado: PASS.

- [ ] **Passo 5: Commit.** `git add -A && git commit -m "feat: login por link, sessão e navegação por papel"`

---

### Tarefa 6: Tela de registro (novo e edição)

**Arquivos:**
- Criar: `src/lib/registros.ts`, `src/lib/config.ts`, `src/lib/rotulos.ts`, `src/paginas/Registrar.tsx`
- Teste: `src/paginas/Registrar.test.tsx`

**Interfaces:**
- Consome: `validarRegistro`, `FormularioRegistro` (Tarefa 1); `supabase` (Tarefa 5).
- Produz:
  ```ts
  // registros.ts — converte snake_case ↔ camelCase
  export function listarRegistros(inicio: Date, fim: Date): Promise<Registro[]>   // medido_em >= inicio e < fim, ordem crescente
  export function obterRegistro(id: string): Promise<Registro | null>
  export function criarRegistro(r: NovoRegistro): Promise<void>
  export function atualizarRegistro(id: string, r: NovoRegistro): Promise<void>
  export function apagarRegistro(id: string): Promise<void>
  // config.ts
  export function obterNomesInsulina(): Promise<NomesInsulina>
  export function salvarNomesInsulina(n: NomesInsulina): Promise<void>
  // rotulos.ts
  export const ROTULO_MOMENTO: Record<Momento, string>   // antes: 'Antes da refeição', depois: 'Depois da refeição', outro: 'Outro momento'
  export const ROTULO_REFEICAO: Record<Refeicao, string> // cafe: 'Café da manhã', almoco: 'Almoço', jantar: 'Jantar', lanche: 'Lanche'
  ```
  As funções lançam `Error` quando o Supabase retorna erro.

- [ ] **Passo 1: Escrever os testes que falham**, com `vi.mock('../lib/registros')` e `vi.mock('../lib/config')` (nomes `{1:'Rápida', 2:'Lenta'}`):
  - O campo de data vem preenchido com o momento atual (`vi.setSystemTime(new Date('2026-12-21T08:15:00-03:00'))` → valor `'2026-12-21T08:15'`).
  - Preencher glicemia `112`, escolher `Antes da refeição` e `Café da manhã`, dose `1,5`, tipo `Rápida`, e clicar em `Salvar`: `criarRegistro` é chamado com `glicemiaMgdl: 112, insulinaUnidades: 1.5, insulinaTipo: 1, momento: 'antes', refeicao: 'cafe'`; em seguida vai para `/historico` e mostra `'Registro salvo.'`
  - Com `Outro momento` escolhido, os botões de refeição não aparecem.
  - Salvar vazio mostra `'Informe a glicemia, a insulina ou as duas.'` e não chama `criarRegistro`.
  - Glicemia `1120` mostra a mensagem de faixa da Tarefa 1.
  - Em `/registrar/abc`, com `obterRegistro` retornando um registro, os campos vêm preenchidos, o botão diz `'Salvar alterações'` e chama `atualizarRegistro('abc', …)`.
  - Se `criarRegistro` rejeitar, mostra `'Não foi possível salvar. Verifique a conexão e tente de novo.'` e mantém os dados digitados.

- [ ] **Passo 2: Rodar e ver falhar.** `npm test`. Esperado: FAIL.

- [ ] **Passo 3: Implementar.** Ordem dos campos: Data e hora (`datetime-local`); Glicemia (`inputMode="numeric"`, sufixo "mg/dL"); Momento (três botões grandes em linha, que quebram em telas estreitas); Refeição (quatro botões, só para antes/depois); Dose (`inputMode="decimal"`, sufixo "unidades"); Tipo (dois botões com os nomes configurados); botão Salvar com largura total no celular. Cada erro aparece abaixo do seu campo. A mensagem `'Registro salvo.'` é passada via `navigate('/historico', { state: { aviso } })`.

- [ ] **Passo 4: Rodar e ver passar.** `npm test`. Esperado: PASS.

- [ ] **Passo 5: Commit.** `git add -A && git commit -m "feat: tela de registro de glicemia e insulina"`

---

### Tarefa 7: Histórico

**Arquivos:**
- Criar: `src/componentes/SeletorPeriodo.tsx`, `src/paginas/Historico.tsx`
- Teste: `src/paginas/Historico.test.tsx`

**Interfaces:**
- Consome: `intervaloDoPeriodo`, `deslocarPeriodo`, `rotuloDoPeriodo` (Tarefa 4); `listarRegistros`, `apagarRegistro`, `obterNomesInsulina`, `ROTULO_*` (Tarefa 6); `useSessao` (Tarefa 5).
- Produz: `export function SeletorPeriodo(props: { escala: Escala; referencia: Date; onMudar(escala: Escala, referencia: Date): void }): JSX.Element`. Botões `Dia` / `Semana` / `Mês`, `‹` (aria-label `'Período anterior'`), o rótulo do período, e `›` (aria-label `'Próximo período'`, desabilitado quando o próximo período começa depois de agora). Escala inicial: `dia`, com hoje como referência.

- [ ] **Passo 1: Escrever os testes que falham** (com `listarRegistros` mockado):
  - Ao abrir, chama `listarRegistros` com o intervalo do dia de hoje. Clicar em `Semana` chama de novo com o intervalo da semana. Clicar em `'Período anterior'` chama com a semana anterior.
  - Mostra os registros do mais recente para o mais antigo, cada um como `'08:15 · 112 mg/dL · Antes da refeição · Café da manhã · 1,5 u Rápida'`. Na semana e no mês, os registros são agrupados por dia, com um cabeçalho `'seg., 21/12'`. Números usam vírgula decimal (`toLocaleString('pt-BR')`).
  - Lista vazia mostra `'Nenhum registro neste período.'`
  - Como dono, cada item tem `Editar` (link para `/registrar/:id`) e `Apagar`. `Apagar` chama `window.confirm('Apagar este registro?')`; se confirmado, chama `apagarRegistro(id)` e o item some.
  - Como responsável, não aparecem `Editar` nem `Apagar`.
  - Mostra o aviso vindo de `location.state.aviso`.

- [ ] **Passo 2: Rodar e ver falhar.** `npm test`. Esperado: FAIL.

- [ ] **Passo 3: Implementar** `SeletorPeriodo` e `Historico`. A lista é uma coluna única de cartões em qualquer largura de tela.

- [ ] **Passo 4: Rodar e ver passar.** `npm test`. Esperado: PASS.

- [ ] **Passo 5: Commit.** `git add -A && git commit -m "feat: histórico por período"`

---

### Tarefa 8: Gráficos

**Arquivos:**
- Criar: `src/componentes/GraficoGlicemia.tsx`, `src/componentes/GraficoInsulina.tsx`, `src/paginas/Graficos.tsx`
- Teste: `src/paginas/Graficos.test.tsx`

**Interfaces:**
- Consome: `SeletorPeriodo` (Tarefa 7), `somarInsulinaPorDia` (Tarefa 4), `listarRegistros` e `obterNomesInsulina` (Tarefa 6).
- Produz:
  ```ts
  export function GraficoGlicemia(props: { registros: Registro[]; inicio: Date; fim: Date }): JSX.Element
  export function GraficoInsulina(props: { dias: ReturnType<typeof somarInsulinaPorDia>; nomes: NomesInsulina }): JSX.Element
  ```

- [ ] **Passo 1: Escrever os testes que falham**, com os dois gráficos mockados (`vi.mock`) para receber e expor as props:
  - Trocar a escala para `Mês` chama `listarRegistros` com o intervalo do mês, e `GraficoGlicemia` recebe esse `inicio`/`fim`.
  - `GraficoGlicemia` recebe só os registros com glicemia; `GraficoInsulina` recebe o resultado de `somarInsulinaPorDia`.
  - Sem registros no período: mostra `'Nenhum registro neste período.'` e nenhum gráfico.

- [ ] **Passo 2: Rodar e ver falhar.** `npm test`. Esperado: FAIL.

- [ ] **Passo 3: Implementar os gráficos.** Carregar o skill `dataviz` antes de escrever o código dos gráficos e seguir as cores e marcas que ele indicar.
  - Glicemia: `LineChart` dentro de `ResponsiveContainer` (altura 240px). Eixo X numérico em milissegundos, com domínio `[inicio, fim]`, e rótulos `HH:mm` no dia ou `dd/MM` na semana e no mês. Eixo Y em mg/dL. Pontos visíveis. Tooltip com data, hora, valor e momento.
  - Insulina: `BarChart` empilhado, `tipo1` e `tipo2`, legenda com os nomes configurados, unidades no eixo Y.
  - Nenhuma faixa de "normal" ou "alvo" é desenhada, porque o app não tem alertas e não define valores de referência.
  - Os gráficos ocupam a largura total, um embaixo do outro, em qualquer tela.

- [ ] **Passo 4: Rodar e ver passar.** `npm test`. Esperado: PASS. Conferir no navegador com `npm run dev`, nas larguras de 320px e 1280px.

- [ ] **Passo 5: Commit.** `git add -A && git commit -m "feat: gráficos de glicemia e insulina"`

---

### Tarefa 9: Responsáveis e ajustes

**Arquivos:**
- Criar: `src/lib/responsaveis.ts`, `src/paginas/Responsaveis.tsx`, `src/paginas/Configuracoes.tsx`
- Teste: `src/paginas/Responsaveis.test.tsx`, `src/paginas/Configuracoes.test.tsx`

**Interfaces:**
- Consome: contrato HTTP da Tarefa 3; `obterNomesInsulina` e `salvarNomesInsulina` (Tarefa 6).
- Produz:
  ```ts
  export function listarResponsaveis(): Promise<Array<{ email: string; convidadoEm: string }>>
  export function convidarResponsavel(email: string): Promise<void>   // supabase.functions.invoke('convidar-responsavel'); lança Error(corpo.erro)
  export function revogarResponsavel(email: string): Promise<void>    // delete em responsaveis
  ```

- [ ] **Passo 1: Escrever os testes que falham:**
  - Responsáveis: lista os e-mails com a data do convite (`'convidado em 21/12/2026'`). Enviar `'mae@exemplo.com'` chama `convidarResponsavel`, mostra `'Convite enviado para mae@exemplo.com.'`, limpa o campo e recarrega a lista. Se a chamada rejeitar com `Error('E-mail inválido.')`, mostra `'E-mail inválido.'`. `'Remover acesso'` chama `window.confirm('Remover o acesso de mae@exemplo.com?')` e, se confirmado, `revogarResponsavel`. Lista vazia mostra `'Ninguém tem acesso ao seu acompanhamento ainda.'`
  - Ajustes: carrega os dois nomes de insulina nos campos. Salvar chama `salvarNomesInsulina({1: …, 2: …})` e mostra `'Ajustes salvos.'`. Um nome vazio mostra `'Dê um nome para cada tipo de insulina.'`. Mais de 40 caracteres mostra `'Use no máximo 40 caracteres.'`

- [ ] **Passo 2: Rodar e ver falhar.** `npm test`. Esperado: FAIL.

- [ ] **Passo 3: Implementar.** No topo da página Responsáveis, uma frase explicando: `'Quem você convidar recebe um e-mail e passa a ver seu histórico e seus gráficos. Essas pessoas não conseguem registrar nem alterar nada.'`

- [ ] **Passo 4: Rodar e ver passar.** `npm test`. Esperado: PASS.

- [ ] **Passo 5: Commit.** `git add -A && git commit -m "feat: convite de responsáveis e ajustes de insulina"`

---

### Tarefa 10: Publicação e verificação ponta a ponta

**Arquivos:**
- Criar: `supabase/templates/convite.html`, `supabase/templates/link-magico.html` (e-mails em português), `LEIAME.md` (como publicar e operar)
- Modificar: `supabase/config.toml` (templates, `enable_signup = false`, `site_url`)

- [ ] **Passo 1: Escrever os e-mails em português.** Convite: assunto `'Você foi convidado para acompanhar a glicemia'`, botão `'Aceitar convite'` com `{{ .ConfirmationURL }}`. Link mágico: assunto `'Seu link de acesso'`, botão `'Entrar'`.

- [ ] **Passo 2: Criar o projeto no Supabase (plano gratuito).** Depois, rodar `npx supabase link` e `npx supabase db push`. No painel: em Authentication → Sign In, desativar "Allow new users to sign up"; definir Site URL e Redirect URLs com o domínio do Pages; colar os templates de e-mail.

- [ ] **Passo 3: Publicar a função.** `npx supabase secrets set SITE_URL=https://<projeto>.pages.dev && npx supabase functions deploy convidar-responsavel`.

- [ ] **Passo 4: Cadastrar o dono.** No SQL Editor, rodar `insert into app_config (email_dono) values ('<email-da-pessoa-com-diabetes>');`. Depois, em Authentication → Users → Invite, convidar esse e-mail.

- [ ] **Passo 5: Publicar o front no Cloudflare Pages.** Usar build `npm run build`, saída `dist`, e as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. O Pages já entrega `index.html` para rotas desconhecidas.

- [ ] **Passo 6: Verificação ponta a ponta no celular real:**
  - O dono entra pelo link e registra glicemia com dose `1,5`. O registro aparece no histórico e nos gráficos.
  - O dono convida um segundo e-mail. A pessoa convidada recebe o e-mail em português, entra e vê histórico e gráficos, sem as abas Registrar, Responsáveis e Ajustes. Abrir `/registrar` na URL redireciona.
  - O dono remove esse acesso. Ao recarregar, a pessoa removida vê `'Este e-mail não tem acesso…'`.
  - Um e-mail não convidado tenta entrar e recebe a mensagem de erro, sem ganhar acesso.
  - Conferir as telas em 320px, num celular comum e no computador.

- [ ] **Passo 7: Escrever o `LEIAME.md`.** Explicar como rodar localmente, os testes, a publicação e os limites do plano gratuito:
  - o Supabase pausa o projeto depois de 7 dias sem uso;
  - o envio de e-mails embutido tem limite por hora, e um SMTP gratuito pode ser configurado se isso atrapalhar.

- [ ] **Passo 8: Commit.** `git add -A && git commit -m "chore: publicação e documentação"`
