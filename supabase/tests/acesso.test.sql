begin;

-- Limpa os dados locais dentro da transação; tudo é desfeito no rollback final.
delete from registros;
delete from responsaveis;
delete from app_config;

create extension if not exists pgtap with schema extensions;
select plan(27);

insert into app_config (email_dono) values ('dono@exemplo.com');
insert into responsaveis (email) values ('mae@exemplo.com');

-- ===== dono =====
set local role authenticated;
set local request.jwt.claims = '{"email":"dono@exemplo.com"}';

select lives_ok(
  $$insert into registros (id, medido_em, glicemia_mgdl, momento) values ('00000000-0000-0000-0000-000000000001', now(), 100, 'antes')$$,
  'dono insere registro válido');
with x as (update registros set glicemia_mgdl = 110 where id = '00000000-0000-0000-0000-000000000001' returning 1) select is((select count(*)::int from x), 1, 'dono atualiza 1 linha');
select is(meu_papel(), 'dono', 'meu_papel do dono');

-- restrições
select throws_ok($$insert into registros (medido_em, glicemia_mgdl, momento) values (now(), 19, 'antes')$$, '23514', null, 'glicemia 19 falha');
select throws_ok($$insert into registros (medido_em, glicemia_mgdl, momento) values (now(), 601, 'antes')$$, '23514', null, 'glicemia 601 falha');
select throws_ok($$insert into registros (medido_em, insulina_unidades) values (now(), 5)$$, '23514', null, 'dose sem tipo falha');
select throws_ok($$insert into registros (medido_em) values (now())$$, '23514', null, 'registro vazio falha');
select throws_ok($$insert into registros (medido_em, glicemia_mgdl) values (now(), 100)$$, '23514', null, 'glicemia sem momento falha');
select throws_ok($$insert into registros (medido_em, glicemia_mgdl, momento, refeicao) values (now(), 100, 'outro', 'cafe')$$, '23514', null, 'refeição com momento outro falha');

-- ===== responsável =====
set local request.jwt.claims = '{"email":"mae@exemplo.com"}';

select is((select count(*)::int from registros), 1, 'responsável lê 1 registro');
select throws_ok($$insert into registros (medido_em, glicemia_mgdl, momento) values (now(), 100, 'antes')$$, '42501', null, 'responsável não insere');
with x as (update registros set glicemia_mgdl = 120 returning 1) select is((select count(*)::int from x), 0, 'responsável atualiza 0 linhas');
with x as (delete from registros returning 1) select is((select count(*)::int from x), 0, 'responsável apaga 0 linhas');
select is((select count(*)::int from responsaveis), 0, 'responsável não vê responsáveis');
select throws_ok($$insert into responsaveis (email) values ('outro@exemplo.com')$$, '42501', null, 'responsável não convida');
with x as (update app_config set nome_insulina_1 = 'X' returning 1) select is((select count(*)::int from x), 0, 'responsável não edita config');
select is(meu_papel(), 'responsavel', 'meu_papel do responsável');

-- maiúsculas
set local request.jwt.claims = '{"email":"Mae@Exemplo.com"}';
select is(meu_papel(), 'responsavel', 'e-mail em maiúsculas é responsável');
select is((select count(*)::int from registros), 1, 'maiúsculas lê registros');

-- ===== dono apaga (delete) e revogação =====
set local request.jwt.claims = '{"email":"dono@exemplo.com"}';
with x as (delete from responsaveis where email = 'mae@exemplo.com' returning 1) select is((select count(*)::int from x), 1, 'dono revoga responsável');

set local request.jwt.claims = '{"email":"mae@exemplo.com"}';
select is((select count(*)::int from registros), 0, 'revogada: 0 registros');
select is(meu_papel(), null, 'revogada: papel nulo');

-- ===== estranho =====
set local request.jwt.claims = '{"email":"x@exemplo.com"}';
select is((select count(*)::int from registros), 0, 'estranho: 0 registros');
select is(meu_papel(), null, 'estranho: papel nulo');

-- ===== dono delete =====
set local request.jwt.claims = '{"email":"dono@exemplo.com"}';
with x as (delete from registros where id = '00000000-0000-0000-0000-000000000001' returning 1) select is((select count(*)::int from x), 1, 'dono apaga 1 linha');

-- ===== anon =====
reset role;
set local role anon;
select throws_ok($$select count(*) from registros$$, '42501', null, 'anon sem acesso a registros');
select throws_ok($$select meu_papel()$$, '42501', null, 'anon sem execute em meu_papel');

reset role;
select * from finish();
rollback;
