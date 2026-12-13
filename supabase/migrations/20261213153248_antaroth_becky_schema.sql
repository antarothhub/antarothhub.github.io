begin;

-- A ficha reservada já existe. Os formatos e dados anteriores ficam intactos.
alter function antaroth_private.validate_document(text, integer, jsonb) rename to validate_pre_becky_document;
alter function antaroth_private.has_sheet_content(jsonb) rename to has_pre_becky_content;

create function antaroth_private.validate_document(p_character_id text, p_schema_version integer, p_document jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  command jsonb := p_document -> 'command';
  journal jsonb := command -> 'log';
  entities constant text[] := array['Fenrir', 'Cerberus', 'Argos'];
begin
  if p_character_id is distinct from 'becky' then
    perform antaroth_private.validate_pre_becky_document(p_character_id, p_schema_version, p_document);
    return;
  end if;
  if p_schema_version is distinct from 1 then
    raise exception using errcode = '22023', message = 'UNSUPPORTED_SHEET_SCHEMA';
  end if;
  if jsonb_typeof(p_document) is distinct from 'object'
    or p_document -> 'beckyVersion' is distinct from '1'::jsonb
    or p_document ?| array['eblisVersion','nyaraVersion','lexohVersion','luccisVersion']
    or jsonb_typeof(command) is distinct from 'object'
    or jsonb_typeof(p_document -> 'vigorByLevel') is distinct from 'object'
    or coalesce(p_document ->> 'dodgeMode', '') not in ('class','general') then
    raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
  end if;

  -- Aplica os mesmos limites e campos comuns das outras fichas.
  perform antaroth_private.validate_pre_becky_document('nyara', p_schema_version, p_document || '{"nyaraVersion":1}');
  if exists (
    select from unnest(array['balance','maximum']) as field(name)
    where case jsonb_typeof(command -> field.name)
      when 'null' then false
      when 'number' then (command ->> field.name)::numeric not between 0 and 9007199254740991
        or (command ->> field.name)::numeric <> trunc((command ->> field.name)::numeric)
      else true end
  ) or exists (
    select from jsonb_each(p_document -> 'vigorByLevel')
    where key !~ '^([1-9]|1[0-5])$' or case jsonb_typeof(value)
      when 'number' then abs(value::text::numeric) > 9007199254740991
        or value::text::numeric <> trunc(value::text::numeric)
      else true end
  ) then
    raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
  end if;

  -- Backups anteriores também podem omitir o diário ou a tabela de PV das entidades.
  if journal is null then
    return;
  end if;
  if jsonb_typeof(journal) is distinct from 'object'
    or jsonb_typeof(journal -> 'entities') is distinct from 'object'
    or jsonb_typeof(journal -> 'focus') is distinct from 'object'
    or (journal ? 'life' and jsonb_typeof(journal -> 'life') is distinct from 'object')
    or not coalesce(journal -> 'favorite' = 'null'::jsonb or journal ->> 'favorite' = any(entities), false)
    or exists (
      select from unnest(array['evasive','blessing','opportunity']) as field(name)
      where jsonb_typeof(journal -> field.name) is distinct from 'boolean'
    ) or (case jsonb_typeof(journal -> 'sacrifice')
      when 'number' then (journal ->> 'sacrifice')::numeric not between 0 and 9007199254740991
        or (journal ->> 'sacrifice')::numeric <> trunc((journal ->> 'sacrifice')::numeric)
      else true end) then
    raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
  end if;
  if exists (
    select from jsonb_each(journal -> 'entities')
    where not (key = any(entities)) or value not in ('"active"'::jsonb, '"destroyed"'::jsonb)
  ) or exists (
    select from jsonb_each(journal -> 'focus')
    where not (key = any(entities)) or value not in ('1'::jsonb, '2'::jsonb)
  ) or exists (
    select from jsonb_each(journal -> 'life')
    where not (key = any(entities)) or case jsonb_typeof(value)
      when 'null' then false
      when 'number' then value::text::numeric not between 0 and 9007199254740991
        or value::text::numeric <> trunc(value::text::numeric)
      else true end
  ) then
    raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
  end if;
end;
$$;

create function antaroth_private.has_sheet_content(p_document jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  command jsonb := p_document -> 'command';
  journal jsonb := command -> 'log';
  manual_data jsonb := p_document;
begin
  if p_document -> 'beckyVersion' = '1'::jsonb
    and not p_document ?| array['eblisVersion','nyaraVersion','lexohVersion','luccisVersion'] then
    if p_document #> '{resources,level}' = '2'::jsonb then
      manual_data := jsonb_set(p_document, '{resources,level}', 'null'::jsonb);
    end if;
    return antaroth_private.has_pre_becky_content(manual_data)
      or command -> 'balance' <> 'null'::jsonb
      or command -> 'maximum' <> 'null'::jsonb
      or p_document -> 'vigorByLevel' <> '{}'::jsonb
      or p_document ->> 'dodgeMode' <> 'class'
      or coalesce(journal - 'life' <> '{"entities":{},"focus":{},"favorite":null,"evasive":false,
        "blessing":false,"opportunity":false,"sacrifice":0}'::jsonb
        or journal -> 'life' <> '{}'::jsonb, false);
  end if;
  return antaroth_private.has_pre_becky_content(p_document);
end;
$$;

revoke all on function antaroth_private.validate_document(text, integer, jsonb),
  antaroth_private.has_sheet_content(jsonb) from public, anon, authenticated, service_role;
grant execute on function antaroth_private.validate_document(text, integer, jsonb),
  antaroth_private.has_sheet_content(jsonb) to antaroth_sync_writer;

-- A chamada sem argumentos mantém o contrato dos clientes anteriores.
create or replace function public.antaroth_observe_sheets()
returns table (character_id text, revision bigint, schema_version integer, document jsonb, updated_at timestamptz)
language sql stable security invoker set search_path = ''
begin atomic
  select sheet.character_id, sheet.revision, sheet.schema_version, sheet.document, sheet.updated_at
  from antaroth_private.observatory_sheets() as sheet
  where sheet.character_id <> 'becky';
end;

create function public.antaroth_observe_sheets(p_include_becky boolean)
returns table (character_id text, revision bigint, schema_version integer, document jsonb, updated_at timestamptz)
language sql stable security invoker set search_path = ''
begin atomic
  select sheet.character_id, sheet.revision, sheet.schema_version, sheet.document, sheet.updated_at
  from antaroth_private.observatory_sheets() as sheet
  where p_include_becky is true or sheet.character_id <> 'becky';
end;

revoke all on function public.antaroth_observe_sheets(boolean) from public, anon, authenticated, service_role;
grant execute on function public.antaroth_observe_sheets(boolean) to authenticated;

commit;
