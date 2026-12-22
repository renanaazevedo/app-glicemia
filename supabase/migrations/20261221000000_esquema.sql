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
