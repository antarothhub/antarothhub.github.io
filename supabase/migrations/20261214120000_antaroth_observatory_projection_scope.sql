begin;

-- Os conjuntos das assinaturas antigas são fixos. Uma concessão futura
-- não deve mudar a resposta recebida por clientes já publicados.
create or replace function public.antaroth_observe_sheets()
returns table (character_id text, revision bigint, schema_version integer, document jsonb, updated_at timestamptz)
language sql stable security invoker set search_path = ''
begin atomic
  select sheet.character_id, sheet.revision, sheet.schema_version, sheet.document, sheet.updated_at
  from antaroth_private.observatory_sheets() as sheet
  where sheet.character_id in ('eblis', 'nyara', 'lexoh', 'luccis');
end;

create or replace function public.antaroth_observe_sheets(p_include_becky boolean)
returns table (character_id text, revision bigint, schema_version integer, document jsonb, updated_at timestamptz)
language sql stable security invoker set search_path = ''
begin atomic
  select sheet.character_id, sheet.revision, sheet.schema_version, sheet.document, sheet.updated_at
  from antaroth_private.observatory_sheets() as sheet
  where sheet.character_id in ('eblis', 'nyara', 'lexoh', 'luccis')
    or (p_include_becky is true and sheet.character_id = 'becky');
end;

-- A lista fixa o escopo da tela e nunca concede acesso. O leitor interno
-- continua validando sessão, perfil, vínculo e concessão através das RLS.
create function public.antaroth_observe_sheets(p_character_ids text[])
returns table (character_id text, revision bigint, schema_version integer, document jsonb, updated_at timestamptz)
language sql stable security invoker set search_path = ''
begin atomic
  select sheet.character_id, sheet.revision, sheet.schema_version, sheet.document, sheet.updated_at
  from antaroth_private.observatory_sheets() as sheet
  where sheet.character_id = any(p_character_ids);
end;

revoke all on function public.antaroth_observe_sheets(text[]) from public, anon, authenticated, service_role;
grant execute on function public.antaroth_observe_sheets(text[]) to authenticated;

commit;
