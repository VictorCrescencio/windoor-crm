-- =====================================================================
-- WINDOOR CRM — SQL adicional (pós-migração)
-- =====================================================================
-- O schema principal (profiles, clients, partners, opportunities, works,
-- quotes, quote_attachments, timeline, sales, losses) JÁ EXISTE no seu
-- Supabase e não é recriado nem alterado estruturalmente por este
-- arquivo, exceto pela SEÇÃO B, que é opcional e usa
-- "IF NOT EXISTS" / "ADD COLUMN IF NOT EXISTS" — ou seja, é seguro
-- rodar mesmo que as colunas já existam (vira no-op).
--
-- SEÇÃO A é o que realmente é novo e necessário: duas funções RPC que
-- o app chama para fechar venda/perda de forma transacional (evita
-- estado parcial se algo falhar no meio do caminho). SEM elas, o botão
-- de fechar venda/perda no app vai falhar (services/opportunitiesService.js
-- chama supabase.rpc(...)).
-- =====================================================================


-- =====================================================================
-- SEÇÃO A — RPCs necessárias (rode esta seção)
-- =====================================================================

-- Requer uma constraint única em sales.opportunity_id e losses.opportunity_id
-- para os upserts dentro das funções funcionarem (uma oportunidade tem no
-- máximo um registro "oficial" de venda/perda). Se essas constraints já
-- existirem no seu schema, o bloco abaixo simplesmente não faz nada.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'sales_opportunity_id_key'
  ) then
    alter table public.sales add constraint sales_opportunity_id_key unique (opportunity_id);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'losses_opportunity_id_key'
  ) then
    alter table public.losses add constraint losses_opportunity_id_key unique (opportunity_id);
  end if;
end
$$;

-- Fechamento de venda em transação única: atualiza opportunities.stage,
-- upsert em sales, e grava evento na timeline — tudo ou nada.
create or replace function public.close_opportunity_as_sale(
  p_opportunity_id uuid,
  p_value numeric,
  p_date date,
  p_payment_terms text,
  p_notes text,
  p_user_id uuid
) returns public.opportunities
language plpgsql
security definer
set search_path = public
as $$
declare
  v_opp public.opportunities;
begin
  update public.opportunities
    set stage = 'venda_fechada',
        updated_at = now()
    where id = p_opportunity_id
    returning * into v_opp;

  if v_opp.id is null then
    raise exception 'Oportunidade % não encontrada', p_opportunity_id;
  end if;

  insert into public.sales (opportunity_id, value, date, payment_terms, notes, responsible_id)
  values (p_opportunity_id, p_value, p_date, p_payment_terms, p_notes, p_user_id)
  on conflict (opportunity_id) do update
    set value = excluded.value,
        date = excluded.date,
        payment_terms = excluded.payment_terms,
        notes = excluded.notes,
        responsible_id = excluded.responsible_id;

  insert into public.timeline (opportunity_id, user_id, type, date, text)
  values (
    p_opportunity_id, p_user_id, 'venda', current_date,
    format('Venda fechada — %s, pagamento: %s.', p_value, coalesce(nullif(p_payment_terms,''),'não informado'))
  );

  return v_opp;
end;
$$;

-- Fechamento de lead perdido em transação única, mesmo padrão acima.
create or replace function public.close_opportunity_as_loss(
  p_opportunity_id uuid,
  p_reason text,
  p_competitor text,
  p_value numeric,
  p_notes text,
  p_user_id uuid
) returns public.opportunities
language plpgsql
security definer
set search_path = public
as $$
declare
  v_opp public.opportunities;
begin
  update public.opportunities
    set stage = 'lead_perdido',
        updated_at = now()
    where id = p_opportunity_id
    returning * into v_opp;

  if v_opp.id is null then
    raise exception 'Oportunidade % não encontrada', p_opportunity_id;
  end if;

  insert into public.losses (opportunity_id, reason, competitor, value, notes)
  values (p_opportunity_id, p_reason, p_competitor, p_value, p_notes)
  on conflict (opportunity_id) do update
    set reason = excluded.reason,
        competitor = excluded.competitor,
        value = excluded.value,
        notes = excluded.notes;

  insert into public.timeline (opportunity_id, user_id, type, date, text)
  values (
    p_opportunity_id, p_user_id, 'perda', current_date,
    format('Lead perdido — motivo: %s.', p_reason)
  );

  return v_opp;
end;
$$;

-- Função auxiliar usada em policies de RLS (opcional — ver Seção C).
create or replace function public.current_user_role()
returns text
language sql
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;


-- =====================================================================
-- SEÇÃO B — Colunas de apoio (OPCIONAL, idempotente)
-- =====================================================================
-- Rode esta seção só se a tela "Excluídos" (lixeira), o campo de
-- permissões, meta ou active ainda não existirem no seu schema atual.
-- Todas as instruções usam IF NOT EXISTS, então rodá-las de novo em
-- colunas que já existem não faz nada (sem erro, sem duplicação).
-- Se seu schema já tem essas colunas, PULE esta seção inteira.

alter table if exists public.opportunities
  add column if not exists deleted boolean not null default false,
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by_id uuid references public.profiles(id);

alter table if exists public.partners
  add column if not exists deleted boolean not null default false,
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by_id uuid references public.profiles(id);

alter table if exists public.profiles
  add column if not exists permissions text[] not null default '{}';

alter table if exists public.profiles
  add column if not exists meta numeric not null default 0;

alter table if exists public.profiles
  add column if not exists active boolean not null default true;

create index if not exists idx_opportunities_deleted on public.opportunities(deleted);
create index if not exists idx_partners_deleted on public.partners(deleted);


-- =====================================================================
-- SEÇÃO C — RLS (OPCIONAL — apenas referência, não execute às cegas)
-- =====================================================================
-- O RLS já está habilitado no seu projeto. Isto é só um esqueleto de
-- referência para o caso de você ainda não ter uma policy de escopo por
-- papel (admin/supervisor veem tudo, vendedor só o que é dele). Adapte
-- para não conflitar com policies já existentes antes de aplicar.

-- create policy "opportunities_select_scope" on public.opportunities
--   for select using (
--     public.current_user_role() in ('admin','supervisor')
--     or responsible_id = auth.uid()
--   );
--
-- create policy "opportunities_write_scope" on public.opportunities
--   for update using (
--     public.current_user_role() in ('admin','supervisor')
--     or responsible_id = auth.uid()
--   );

-- =====================================================================
-- FIM
-- =====================================================================
