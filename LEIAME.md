# Diário de Glicemia

Aplicativo web (funciona bem no celular) em que uma pessoa com diabetes (o **dono**) registra glicemia e insulina e vê o histórico e gráficos.
Pessoas convidadas (os **responsáveis**) só podem acompanhar, sem editar nada.

Tecnologias: React 19, Vite, TypeScript e Supabase.

## 1. Rodar no seu computador

**Pré-requisitos:** Node.js (versão atual LTS) e Docker em execução. Você **não** precisa instalar o `psql`: os comandos de banco abaixo usam o Docker.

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
   echo "insert into app_config (email_dono) values (lower('<email-da-pessoa-com-diabetes>'));" | \
     docker exec -i $(docker ps --format '{{.Names}}' | grep supabase_db) psql -U postgres
   ```
2. Crie a conta do dono, já com senha, pela API de administração (use a `SERVICE_ROLE_KEY` do `npx supabase status`). A senha precisa ter pelo menos 8 caracteres.
   > ⚠️ **Essa chave dá acesso total ao banco. Nunca compartilhe, nunca publique e nunca coloque no Git nem no `.env` do site.**
   ```bash
   curl -X POST http://127.0.0.1:54321/auth/v1/admin/users \
     -H "apikey: <service-role-key>" -H "Authorization: Bearer <service-role-key>" \
     -H "Content-Type: application/json" \
     -d '{"email":"<email-da-pessoa-com-diabetes>","password":"<senha>","email_confirm":true}'
   ```
3. Entre no app com esse e-mail e essa senha. Os e-mails locais (convites e "Esqueci minha senha") não saem de verdade: eles aparecem no Mailpit, em http://127.0.0.1:54324.

#### Convidar responsáveis no computador

A tela **Responsáveis** usa a função de convite, que precisa do "edge runtime" do Supabase. O comando de início acima o desliga para economizar memória, então, **para testar convites de responsáveis localmente**:

1. Inicie sem o `edge-runtime` na lista de itens desligados:
   ```bash
   npx supabase start -x studio,imgproxy,vector,logflare,realtime,storage-api,supavisor
   ```
2. Em outro terminal, deixe a função rodando:
   ```bash
   npx supabase functions serve
   ```

Sem isso, o convite na tela Responsáveis dá erro localmente (o resto do app funciona normalmente).

Para parar: `npx supabase stop`. Para zerar o banco local: `npx supabase db reset`.

## 2. Testes

```bash
npm test          # testes do front-end
npm run test:db   # testes do banco (precisa do Supabase local rodando)
```

## 3. Publicar (passo a passo)

Você vai precisar de contas gratuitas no [Supabase](https://supabase.com) e no [Cloudflare](https://dash.cloudflare.com).

> **Atenção à ordem:** o endereço do site (`https://<projeto>.pages.dev`) só existe depois que o site é publicado no Cloudflare (passo 3.2). **Não convide ninguém antes de configurar o SMTP (passo 3.3) e a Site URL (passo 3.4)**: o e-mail de convite leva ao endereço configurado, e um convite enviado cedo demais aponta para o lugar errado e a pessoa não consegue entrar.

### 3.1 Criar o projeto no Supabase
1. No painel do Supabase: **New project** (plano Free). Anote a senha do banco e o *Project ref* (aparece na URL do painel).
2. No terminal, dentro do projeto:
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
3. Em **Project Settings → API**, copie a *Project URL* e a chave *anon/public* (você usará no próximo passo).

### 3.2 Publicar o site no Cloudflare Pages (para descobrir o endereço)
1. Painel Cloudflare: **Workers & Pages → Create → Pages → Connect to Git** (ou envie a pasta `dist`).
2. Configurações de build: comando `npm run build`, pasta de saída `dist`.
3. Variáveis de ambiente: `VITE_SUPABASE_URL` (a Project URL) e `VITE_SUPABASE_ANON_KEY` (a chave anon/public).
4. O Pages já entrega o `index.html` para rotas desconhecidas, então não precisa de configuração extra.
5. Ao terminar, copie o endereço final: `https://<projeto>.pages.dev`.

### 3.3 Configurar o envio de e-mails (SMTP) — obrigatório antes de convidar

O envio de e-mails embutido do Supabase **só entrega para pessoas da equipe do seu projeto** e tem limite muito baixo. Na prática, os convites para familiares **não chegam**. Por isso, antes de convidar qualquer pessoa (inclusive o dono), configure um servidor de e-mail gratuito. Um que funciona sem você ter um domínio próprio é o **Brevo** (plano gratuito):

1. Crie uma conta em [brevo.com](https://www.brevo.com) e confirme seu e-mail.
2. Cadastre e **verifique um remetente**: no Brevo, vá em *Senders, Domains & Dedicated IPs → Senders* e adicione um e-mail seu (por exemplo, o seu Gmail). O Brevo envia uma mensagem de confirmação; clique no link.
3. Pegue as credenciais SMTP: no Brevo, *SMTP & API → SMTP*. Anote o **login** e gere uma **chave SMTP** (é a "senha").
4. No painel do Supabase, abra **Authentication → Emails → SMTP Settings** e ative o **custom SMTP** (SMTP personalizado). Preencha:
   - *Host:* `smtp-relay.brevo.com`
   - *Port:* `587`
   - *Username:* o login SMTP do Brevo
   - *Password:* a chave SMTP do Brevo
   - *Sender email:* o mesmo e-mail que você verificou no passo 2
   - *Sender name:* por exemplo, `Diário de Glicemia`
5. Salve.

> Os nomes dos menus podem mudar com o tempo. Se algum não estiver igual, confira a documentação atual do [Supabase](https://supabase.com/docs/guides/auth/auth-smtp) e do Brevo.
> Guarde a chave SMTP como uma senha: não compartilhe nem coloque no Git.

### 3.4 Configurar o login (painel do Supabase)
- **Authentication → Sign In / Providers**: desative **Allow new users to sign up**.
- **Authentication → Sign In / Providers → Email**: em *Minimum password length*, coloque `8`.
- **Deixe desligado** *Secure password change* (em **Authentication → Sign In / Providers → Email**). O app não pede a senha atual para trocar a senha, e com essa opção ligada a troca falharia.
- **Authentication → URL Configuration**: em *Site URL* coloque `https://<projeto>.pages.dev`. Em *Redirect URLs*, adicione `https://<projeto>.pages.dev/**` (com o `/**` no fim, para os links de "criar senha" funcionarem).
- **Authentication → Emails → Templates**:
  - *Invite user*: assunto `Você foi convidado para acompanhar a glicemia`; cole o conteúdo de `supabase/templates/convite.html`.
  - *Reset Password*: assunto `Crie sua senha`; cole o conteúdo de `supabase/templates/senha.html`.
  - O modelo *Magic Link* não é mais usado pelo app; pode deixar como está.

### 3.5 Publicar a função de convite
> ⚠️ O `supabase login` e as chaves do projeto (`SERVICE_ROLE` / secret) dão controle total. Nunca compartilhe nem publique essas chaves, e nunca as coloque no Git.

```bash
npx supabase secrets set SITE_URL=https://<projeto>.pages.dev
npx supabase functions deploy convidar-responsavel
```

### 3.6 Cadastrar o dono (só agora, com tudo configurado)
No painel: **SQL Editor** e rode:
```sql
insert into app_config (email_dono) values (lower('<email-da-pessoa-com-diabetes>'));
```
Depois, em **Authentication → Users → Add user → Create new user**, crie esse mesmo e-mail com uma senha de pelo menos 8 caracteres e marque **Auto Confirm User**. O dono já entra no app com e-mail e senha, sem precisar de e-mail de convite.

## 4. Checklist de verificação (no celular real)

- [ ] O dono entra com e-mail e senha e registra uma glicemia com dose `1,5`. O registro aparece no histórico e nos gráficos.
- [ ] O dono convida um segundo e-mail. A pessoa convidada recebe o e-mail em português, abre o link, cria a senha e vê histórico e gráficos, **sem** as abas Registrar, Responsáveis e Ajustes. Abrir `/registrar` na URL redireciona.
- [ ] Depois de tocar em **Sair**, a pessoa convidada entra de novo só com e-mail e senha.
- [ ] Na tela de entrada, **Esqueci minha senha** manda um e-mail "Crie sua senha"; o link abre a tela para criar uma nova senha.
- [ ] O dono remove esse acesso. Ao recarregar, a pessoa removida vê "Este e-mail não tem acesso…".
- [ ] Um e-mail não convidado tenta entrar e recebe a mensagem de erro, sem ganhar acesso.
- [ ] As telas estão boas em 320px, num celular comum e no computador.

## 5. Limites do plano gratuito

- **Pausa por inatividade:** o Supabase pausa o projeto após 7 dias sem uso. Para voltar, abra o painel e clique em **Restore project**. Usar o app de vez em quando evita isso.
- **E-mails:** o envio embutido do Supabase só entrega para a equipe do projeto e tem limite baixo, por isso o SMTP gratuito (passo 3.3) é obrigatório. O plano gratuito do Brevo tem um limite diário de envios, mais do que suficiente para este uso.

## 6. Se algo der errado

- **A pessoa convidada não consegue entrar ("E-mail ou senha incorretos").** Ela ainda não criou a senha. O **primeiro acesso é pelo link do e-mail de convite**, que leva à tela de criar senha. Se o convite se perdeu, ela pode usar **Esqueci minha senha** na tela de entrada.
- **O link abre o app, mas não a tela de criar senha.** Confira a *Site URL* e as *Redirect URLs* (passo 3.4) e o segredo `SITE_URL` (passo 3.5). Corrija e peça um novo link. Enquanto isso, quem já entrou pode criar a senha pelo item **Senha**, no topo do app.
- **Alguém abriu o convite mas fechou antes de salvar a senha.** A conta fica sem senha e a tela de entrada diz "E-mail ou senha incorretos". Use **Esqueci minha senha** para receber o link de novo.
- **O convite se perdeu, expirou ou foi enviado antes da Site URL estar certa.** Envie de novo:
  - *Dono:* use **Esqueci minha senha** na tela de entrada. Se nem isso funcionar, no painel do Supabase, **Authentication → Users**, abra o usuário e defina uma nova senha.
  - *Responsáveis:* no app, na tela **Responsáveis**, envie o convite outra vez para o e-mail da pessoa. Quem já tinha conta recebe o e-mail "Crie sua senha".
- **O link do e-mail abre o endereço errado.** Confira a Site URL (passo 3.4) e o segredo `SITE_URL` (passo 3.5); depois reenvie o convite.
- **O convite não chega.** Confira o SMTP (passo 3.3): se ele não estiver configurado e ativado, o Supabase só envia para a equipe do projeto. Veja também a caixa de spam, se o remetente foi verificado no Brevo e se o *host*, a porta, o login e a chave SMTP estão certos.
