# Diário de Glicemia

Aplicativo web (funciona bem no celular) em que uma pessoa com diabetes (o **dono**) registra glicemia e insulina e vê o histórico e gráficos.
Pessoas convidadas (os **responsáveis**) só podem acompanhar, sem editar nada.

Tecnologias: React 19, Vite, TypeScript e Supabase.

## 1. Rodar no seu computador

**Pré-requisitos:** Node.js (versão atual LTS) e Docker em execução.

```bash
npm install
cp .env.example .env
npx supabase start -x studio,imgproxy,vector,logflare,realtime,storage-api,edge-runtime,supavisor
npx supabase status      # mostra a URL e a chave "Publishable"/anon
```

Edite o `.env` e preencha:

```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<chave anon/publishable mostrada pelo status>
```

Depois:

```bash
npm run dev      # abre em http://localhost:5173
```

### Criar o dono local

1. Cadastre o e-mail do dono:
   ```bash
   psql postgresql://postgres:postgres@127.0.0.1:54322/postgres \
     -c "insert into app_config (email_dono) values ('<email-da-pessoa-com-diabetes>');"
   ```
2. Convide o mesmo e-mail pela API de administração (use a `SERVICE_ROLE_KEY` do `npx supabase status`):
   ```bash
   curl -X POST http://127.0.0.1:54321/auth/v1/invite \
     -H "apikey: <service-role-key>" -H "Authorization: Bearer <service-role-key>" \
     -H "Content-Type: application/json" -d '{"email":"<email-da-pessoa-com-diabetes>"}'
   ```
3. Os e-mails locais não saem de verdade: abra o Mailpit em http://127.0.0.1:54324, clique no link do convite e depois use o app.

Para parar: `npx supabase stop`. Para zerar o banco local: `npx supabase db reset`.

## 2. Testes

```bash
npm test          # testes do front-end
npm run test:db   # testes do banco (precisa do Supabase local rodando)
```

## 3. Publicar (passo a passo)

Você vai precisar de contas gratuitas no [Supabase](https://supabase.com) e no [Cloudflare](https://dash.cloudflare.com).

### 3.1 Criar o projeto no Supabase
1. No painel do Supabase: **New project** (plano Free). Anote a senha do banco e o *Project ref* (aparece na URL do painel).
2. No terminal, dentro do projeto:
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```

### 3.2 Configurar o login (painel do Supabase)
- **Authentication → Sign In / Providers**: desative **Allow new users to sign up**.
- **Authentication → URL Configuration**: em *Site URL* e *Redirect URLs* coloque o endereço do Pages, ex.: `https://<projeto>.pages.dev` (você descobre o endereço no passo 3.5; volte aqui depois, se necessário).
- **Authentication → Emails → Templates**:
  - *Invite user*: assunto `Você foi convidado para acompanhar a glicemia`; cole o conteúdo de `supabase/templates/convite.html`.
  - *Magic Link*: assunto `Seu link de acesso`; cole o conteúdo de `supabase/templates/link-magico.html`.

### 3.3 Publicar a função de convite
```bash
npx supabase secrets set SITE_URL=https://<projeto>.pages.dev
npx supabase functions deploy convidar-responsavel
```

### 3.4 Cadastrar o dono
No painel: **SQL Editor** e rode:
```sql
insert into app_config (email_dono) values ('<email-da-pessoa-com-diabetes>');
```
Depois, **Authentication → Users → Invite user** e convide esse mesmo e-mail.

### 3.5 Publicar o site no Cloudflare Pages
1. Painel Cloudflare: **Workers & Pages → Create → Pages → Connect to Git** (ou envie a pasta `dist`).
2. Configurações de build: comando `npm run build`, pasta de saída `dist`.
3. Variáveis de ambiente: `VITE_SUPABASE_URL` (Supabase → **Project Settings → API → Project URL**) e `VITE_SUPABASE_ANON_KEY` (a chave *anon/public* da mesma tela).
4. O Pages já entrega o `index.html` para rotas desconhecidas, então não precisa de configuração extra.
5. Copie o endereço final (`https://<projeto>.pages.dev`) e confira os passos 3.2 e 3.3 com ele.

## 4. Checklist de verificação (no celular real)

- [ ] O dono entra pelo link do e-mail e registra uma glicemia com dose `1,5`. O registro aparece no histórico e nos gráficos.
- [ ] O dono convida um segundo e-mail. A pessoa convidada recebe o e-mail em português, entra e vê histórico e gráficos, **sem** as abas Registrar, Responsáveis e Ajustes. Abrir `/registrar` na URL redireciona.
- [ ] O dono remove esse acesso. Ao recarregar, a pessoa removida vê "Este e-mail não tem acesso…".
- [ ] Um e-mail não convidado tenta entrar e recebe a mensagem de erro, sem ganhar acesso.
- [ ] As telas estão boas em 320px, num celular comum e no computador.

## 5. Limites do plano gratuito

- **Pausa por inatividade:** o Supabase pausa o projeto após 7 dias sem uso. Para voltar, abra o painel e clique em **Restore project**. Usar o app de vez em quando evita isso.
- **E-mails:** o envio embutido do Supabase tem limite por hora (poucos e-mails). Se atrapalhar, configure um SMTP gratuito (por exemplo Resend ou Brevo) em **Authentication → Emails → SMTP Settings**.
