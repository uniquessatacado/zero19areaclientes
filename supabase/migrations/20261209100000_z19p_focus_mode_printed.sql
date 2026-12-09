-- 09/12 · MODO FOCO E "JÁ IMPRESSA" POR ARTE (019).
-- Dono: "botão de ativar e desativar o modo foco"; "mudou, fica ativo independente da pessoa e do aparelho, até mudar novamente";
-- "tudo modular: em configurações posso tirar, colocar, editar, ativar e desativar". "Escolher arte que já tenho impressa, marcar
-- como já impressa, e fica pendente só as que não estão impressas, para jogar no filme".
--
-- 1) z19p_ui_settings: uma linha por conta (owner) com o modo foco ligado/desligado e a configuração do modo foco (menu, botões do
--    filme, barra de baixo, filtros da página Pedidos a produzir e atalhos). Ligar/desligar: qualquer pessoa da equipe.
--    Configurar: administrador da conta.
-- 2) z19p_zero19_mark_items_printed(ids, undo): marca artes (aplicações) como impressas (vão para "em produção" = aguardando
--    prensar), de qualquer etapa antes da produção (inclusive sem arte no sistema: impressa por fora). Desfazer volta para a etapa
--    de antes (guardada em metadata.printed_manual).

create table if not exists public.z19p_ui_settings (
  owner_id uuid primary key,
  focus_enabled boolean not null default false,
  focus_config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  updated_by_name text
);
alter table public.z19p_ui_settings enable row level security;
revoke all on public.z19p_ui_settings from anon, authenticated;

create or replace function public.z19p_focus_get()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select case when auth.uid() is null then null else coalesce(
    (select jsonb_build_object('enabled', s.focus_enabled, 'config', s.focus_config, 'updated_at', s.updated_at, 'updated_by', s.updated_by_name)
       from public.z19p_ui_settings s where s.owner_id = public.z19p_current_account_owner()),
    jsonb_build_object('enabled', false, 'config', '{}'::jsonb, 'updated_at', null, 'updated_by', null)) end;
$function$;

create or replace function public.z19p_focus_set(p_enabled boolean)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare own uuid := public.z19p_current_account_owner(); who text;
begin
  if auth.uid() is null or own is null then raise exception 'Entre com a sua conta.'; end if;
  select p.full_name into who from public.z19p_profiles p where p.id = auth.uid();
  insert into public.z19p_ui_settings(owner_id, focus_enabled, updated_at, updated_by, updated_by_name)
    values (own, coalesce(p_enabled, false), now(), auth.uid(), left(coalesce(who, ''), 120))
    on conflict (owner_id) do update set focus_enabled = excluded.focus_enabled, updated_at = now(),
      updated_by = excluded.updated_by, updated_by_name = excluded.updated_by_name;
  return public.z19p_focus_get();
end
$function$;

create or replace function public.z19p_focus_save_config(p_config jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare own uuid := public.z19p_current_account_owner(); who text;
begin
  if auth.uid() is null or own is null then raise exception 'Entre com a sua conta.'; end if;
  if auth.uid() <> own and not exists (select 1 from public.z19p_profiles p where p.id = auth.uid() and p.active and p.role = 'admin') then
    raise exception 'Só o administrador muda a configuração do modo foco.';
  end if;
  if p_config is null or jsonb_typeof(p_config) <> 'object' then raise exception 'Configuração inválida.'; end if;
  if octet_length(p_config::text) > 60000 then raise exception 'Configuração grande demais.'; end if;
  select p.full_name into who from public.z19p_profiles p where p.id = auth.uid();
  insert into public.z19p_ui_settings(owner_id, focus_config, updated_at, updated_by, updated_by_name)
    values (own, p_config, now(), auth.uid(), left(coalesce(who, ''), 120))
    on conflict (owner_id) do update set focus_config = excluded.focus_config, updated_at = now(),
      updated_by = excluded.updated_by, updated_by_name = excluded.updated_by_name;
  return public.z19p_focus_get();
end
$function$;

revoke all on function public.z19p_focus_get() from public, anon;
revoke all on function public.z19p_focus_set(boolean) from public, anon;
revoke all on function public.z19p_focus_save_config(jsonb) from public, anon;
grant execute on function public.z19p_focus_get() to authenticated;
grant execute on function public.z19p_focus_set(boolean) to authenticated;
grant execute on function public.z19p_focus_save_config(jsonb) to authenticated;

create or replace function public.z19p_zero19_mark_items_printed(p_work_item_ids uuid[], p_undo boolean default false)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  own uuid := public.z19p_current_account_owner();
  tenant constant uuid := '0e885daf-b461-4384-b2c2-8ed2cf33478b';
  w public.z19p_zero19_work_items; changed integer := 0; projects uuid[] := '{}'; project uuid; back_to text;
begin
  if auth.uid() is null or own is distinct from '96d8732c-9576-4af9-9fe7-cdee065c14e6'::uuid then raise exception 'Acesso não autorizado.'; end if;
  if coalesce(cardinality(p_work_item_ids), 0) = 0 then raise exception 'Escolha pelo menos uma arte.'; end if;
  if cardinality(p_work_item_ids) > 300 then raise exception 'Artes demais de uma vez.'; end if;
  perform set_config('z19p.owner_override', own::text, true);
  for w in select * from public.z19p_zero19_work_items
      where id = any(p_work_item_ids) and owner_id = own and tenant_id = tenant order by id for update loop
    if not coalesce(p_undo, false) then
      if w.stage not in ('awaiting_art', 'art_received', 'awaiting_halftone', 'awaiting_font', 'ready_production') then continue; end if;
      if exists (select 1 from public.z19p_production_pauses pp where pp.owner_id = own and pp.ended_at is null and (pp.scope = 'printer' or pp.project_id = w.project_id)) then
        raise exception 'Retome a produção antes de marcar como impressa.';
      end if;
      update public.z19p_zero19_work_items set stage = 'production', production_started_at = coalesce(production_started_at, now()), updated_at = now(),
        metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('printed_manual', jsonb_build_object('from_stage', w.stage, 'at', now(), 'by', auth.uid()))
        where id = w.id;
      update public.personalization_sales s set status = 'IN_PROGRESS', started_at = coalesce(started_at, now()), updated_at = now()
        where s.id = w.personalization_sale_id and s.tenant_id = tenant and s.status not in ('IN_PROGRESS', 'DONE', 'DELIVERED', 'CANCELLED');
      update public.z19p_asset_placements a set production_state = 'production', exported_at = coalesce(exported_at, now()), updated_at = now(), updated_by = auth.uid()
        where a.owner_id = own and a.project_id = w.project_id and a.external_order_item_ref = w.personalization_sale_id::text and a.production_state = 'pending';
    else
      if w.stage <> 'production' then continue; end if;
      back_to := coalesce(w.metadata->'printed_manual'->>'from_stage', 'ready_production');
      if back_to not in ('awaiting_art', 'art_received', 'awaiting_halftone', 'awaiting_font', 'ready_production') then back_to := 'ready_production'; end if;
      update public.z19p_zero19_work_items set stage = back_to, production_started_at = null, updated_at = now(),
        metadata = coalesce(metadata, '{}'::jsonb) - 'printed_manual'
        where id = w.id;
      update public.personalization_sales s set status = 'PENDING', started_at = null, updated_at = now()
        where s.id = w.personalization_sale_id and s.tenant_id = tenant and s.status = 'IN_PROGRESS';
      update public.z19p_asset_placements a set production_state = 'pending', exported_at = null, updated_at = now(), updated_by = auth.uid()
        where a.owner_id = own and a.project_id = w.project_id and a.external_order_item_ref = w.personalization_sale_id::text and a.production_state = 'production';
    end if;
    changed := changed + 1;
    if w.project_id is not null and not (w.project_id = any(projects)) then projects := projects || w.project_id; end if;
    insert into public.z19p_audit_log(owner_id, actor_user_id, workspace_id, project_id, entity_type, entity_id, action, description, metadata)
      values (own, auth.uid(), w.workspace_id, w.project_id, 'zero19_work_item', w.id::text,
        case when coalesce(p_undo, false) then 'zero19_printed_undo' else 'zero19_printed_manual' end,
        case when coalesce(p_undo, false) then 'Desfez "já impressa" (Pedidos a produzir).' else 'Marcou "já impressa" (Pedidos a produzir).' end,
        jsonb_build_object('order_id', w.order_id, 'from_stage', w.stage, 'personalization_sale_id', w.personalization_sale_id));
  end loop;
  foreach project in array projects loop perform public.z19p_zero19_refresh_project(project); end loop;
  perform set_config('z19p.owner_override', '', true);
  return jsonb_build_object('changed', changed);
end
$function$;

revoke all on function public.z19p_zero19_mark_items_printed(uuid[], boolean) from public, anon;
grant execute on function public.z19p_zero19_mark_items_printed(uuid[], boolean) to authenticated;

-- 3) Curvas de cor do TIFF salvas no banco (09/12, dono: "salvar a curva de cor, dar um nome, e depois usar aquela curva; fica
--    salvo no banco de dados certinho"). Uma lista por conta ({defaultId, profiles:[{id,name,inputPercent,outputPercent}]}),
--    qualquer pessoa da equipe salva (é trabalho de produção). A curva padrão ZERO19 54 → 34 continua fixa no app.
alter table public.z19p_ui_settings add column if not exists curve_library jsonb;

create or replace function public.z19p_curves_get()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select case when auth.uid() is null then null else
    (select s.curve_library from public.z19p_ui_settings s where s.owner_id = public.z19p_current_account_owner()) end;
$function$;

create or replace function public.z19p_curves_save(p_library jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare own uuid := public.z19p_current_account_owner(); clean jsonb;
begin
  if auth.uid() is null or own is null then raise exception 'Entre com a sua conta.'; end if;
  if p_library is null or jsonb_typeof(p_library) <> 'object' or jsonb_typeof(coalesce(p_library->'profiles', '[]'::jsonb)) <> 'array' then raise exception 'Curvas inválidas.'; end if;
  if jsonb_array_length(coalesce(p_library->'profiles', '[]'::jsonb)) > 200 or octet_length(p_library::text) > 60000 then raise exception 'Curvas demais.'; end if;
  select jsonb_build_object('defaultId', left(coalesce(p_library->>'defaultId', 'zero19-54-34'), 80),
    'profiles', coalesce(jsonb_agg(jsonb_build_object('id', left(e->>'id', 80), 'name', left(coalesce(nullif(btrim(e->>'name'), ''), 'Curva sem nome'), 60),
      'inputPercent', greatest(1, least(99, round(coalesce((e->>'inputPercent')::numeric, 54))::integer)),
      'outputPercent', greatest(1, least(99, round(coalesce((e->>'outputPercent')::numeric, 34))::integer)))) filter (where coalesce(e->>'id', '') <> ''), '[]'::jsonb))
    into clean from jsonb_array_elements(coalesce(p_library->'profiles', '[]'::jsonb)) e;
  insert into public.z19p_ui_settings(owner_id, curve_library, updated_at, updated_by)
    values (own, clean, now(), auth.uid())
    on conflict (owner_id) do update set curve_library = excluded.curve_library, updated_at = now(), updated_by = excluded.updated_by;
  return clean;
end
$function$;

revoke all on function public.z19p_curves_get() from public, anon;
revoke all on function public.z19p_curves_save(jsonb) from public, anon;
grant execute on function public.z19p_curves_get() to authenticated;
grant execute on function public.z19p_curves_save(jsonb) to authenticated;

-- 4) Pronto/Entregue sem avisar o cliente (09/12, dono: "já vem marcado avisar o cliente; se eu desmarcar, só altera no sistema").
--    zero19_board_ready/zero19_board_deliver chamam as funções de sempre e, com p_notify = false, anotam a etapa nova em
--    zero19_wa_private.order_state (a varredura não manda) e cancelam aviso pendente do pedido, na mesma transação.
-- (aplicado em 09/12; ver o texto completo no banco: political_private.zero19_wa_skip, public.zero19_board_ready, public.zero19_board_deliver)
