# Premissas do projeto: app de acompanhamento de glicemia

Status: aprovado em 2026-12-21. Itens marcados como **(decisão minha)** foram escolhidos durante a entrevista sem confirmação explícita e podem ser revistos.

## 1. Intenção e motivação

Criar um app web sob medida para a rotina de uma pessoa com diabetes. O app registra a glicemia e a insulina aplicada, e permite que os responsáveis acompanhem o histórico à distância para ficarem tranquilos quando a pessoa não está por perto.

Motivações declaradas:
- ter um app customizado para o que uma pessoa com diabetes realmente precisa;
- evitar o custo de assinatura dos apps que existem hoje.

## 2. Quem usa

O app é de uso pessoal: existe **uma única pessoa com diabetes** por instalação.

**Pessoa com diabetes (usuária principal, opera o app no dia a dia)**
- Registra a glicemia atual.
- Registra a dose de insulina aplicada e indica qual dos dois tipos de insulina usou.
- Indica se a medição foi feita antes ou depois de uma refeição.
- Convida responsáveis por e-mail.
- Pode retirar o acesso de qualquer responsável a qualquer momento.

**Responsáveis (familiares, cuidadores)**
- Recebem um convite por e-mail para ter acesso.
- Acompanham pelo celular ou pelo computador.
- Veem **somente o histórico e os gráficos**.
- Não registram, não editam e não acessam configurações.

## 3. O que o app faz

### 3.1 Registro
Cada registro contém:
- **Data e hora**: por padrão o momento atual, com possibilidade de ajuste **(decisão minha)**.
- **Valor da glicemia** em **mg/dL**, a unidade usada no Brasil **(decisão minha)**.
- **Momento da medição**: antes ou depois de uma refeição. Também há a opção "outro momento", para medições fora das refeições **(decisão minha)**.
- **Refeição** (café da manhã, almoço, jantar, lanche), opcional **(decisão minha)**.
- **Dose de insulina** em unidades, com o **tipo** (um dos dois tipos que a pessoa usa).

Regras:
- A dose de insulina é opcional em cada registro, e também é possível registrar só a insulina, sem glicemia. Isso cobre a insulina de ação longa, que costuma ser aplicada em horário fixo e não ligada às refeições **(decisão minha)**.
- Os nomes dos dois tipos de insulina são configuráveis pela pessoa **(decisão minha)**.
- A pessoa pode editar e apagar os próprios registros **(decisão minha)**.

### 3.2 Histórico e gráficos
- Lista cronológica dos registros.
- Gráficos de glicemia e de doses de insulina.
- Os gráficos podem ser vistos por **dia, semana ou mês**, à escolha de quem está olhando.
- A mesma visão de histórico e gráficos fica disponível para os responsáveis, somente para leitura.

### 3.3 Acesso dos responsáveis
- A pessoa com diabetes informa o e-mail do responsável e o app envia um convite.
- Ao aceitar, o responsável passa a ter acesso de leitura ao histórico e aos gráficos.
- A pessoa vê a lista de responsáveis com acesso e pode revogar qualquer um.

## 4. Não objetivos

- **Não calcula nem sugere doses de insulina.** Essa decisão é da pessoa e do médico.
- **Não emite alertas** de glicemia alta ou baixa, nem para a pessoa nem para os responsáveis.
- **Não exporta o histórico.**
- **Não funciona offline.** O uso é sempre com internet.
- **Responsáveis não registram nem alteram dados.**
- **Não substitui orientação médica.**
- Não atende várias pessoas com diabetes. É um app de uso pessoal.

## 5. Restrições

- **Plataforma:** aplicação web responsiva que funciona em celular e computador, em qualquer tamanho de tela.
- **Uso principal:** celular, pela pessoa com diabetes. Os responsáveis usam celular ou computador.
- **Conectividade:** requer internet.
- **Custo:** zero ou quase zero por mês, sem assinatura. Isso vale para hospedagem, banco de dados e envio de e-mails de convite.
- **Privacidade:** dados de saúde são sensíveis. O acesso exige login, cada responsável só vê o que foi autorizado, e a pessoa com diabetes pode revogar o acesso.
- **Idioma:** português do Brasil **(decisão minha)**.

## 6. Escolhas técnicas

- Aplicação web responsiva, sem app nativo, com um único código para celular e computador **(decisão minha)**.
- Ficam para a etapa de planejamento: tecnologias, onde os dados ficam guardados, como funciona o login e qual serviço envia os e-mails. A escolha precisa respeitar o custo zero ou quase zero.
- **Login com e-mail e senha** (decisão do usuário em 2026-12-23, no lugar do link por e-mail). O primeiro acesso é pelo convite, que leva à criação da senha. Há "Esqueci minha senha" e a opção de trocar a senha dentro do app. Senha com no mínimo 8 caracteres.

## 7. Critério de sucesso

- A pessoa com diabetes registra glicemia e insulina pelo celular em poucos segundos, no dia a dia, e deixa de precisar de um app pago.
- Os responsáveis abrem o histórico e os gráficos quando querem e ficam tranquilos sem precisar perguntar.
