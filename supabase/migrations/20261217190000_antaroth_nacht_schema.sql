begin;

-- Nacht já tem uma linha reservada. O vínculo e a concessão são uma etapa separada.
alter function antaroth_private.validate_document(text, integer, jsonb) rename to validate_pre_nacht_document;
alter function antaroth_private.has_sheet_content(jsonb) rename to has_pre_nacht_content;

create function antaroth_private.validate_document(p_character_id text, p_schema_version integer, p_document jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $validate$
declare
  marked jsonb := p_document -> 'marked';
  identity jsonb := p_document -> 'identity';
  power_ids constant text[] := array['sede','versatil','retirada','precisao','imperceptivel','nefasta',
    'escalada','caminhante','avatar','animal','regeneracao','imparavel','dominacao','invadir',
    'vicissitude','acerto','desejo','berco','controlada'];
begin
  if p_character_id is distinct from 'nacht' then
    perform antaroth_private.validate_pre_nacht_document(p_character_id, p_schema_version, p_document);
    return;
  end if;
  if p_schema_version is distinct from 1 then
    raise exception using errcode = '22023', message = 'UNSUPPORTED_SHEET_SCHEMA';
  end if;
  if jsonb_typeof(p_document) is distinct from 'object'
    or p_document -> 'nachtVersion' is distinct from '1'::jsonb
    or p_document ?| array['eblisVersion','nyaraVersion','lexohVersion','luccisVersion','beckyVersion']
    or jsonb_typeof(identity) is distinct from 'object'
    or jsonb_typeof(identity -> 'player') is distinct from 'string'
    or jsonb_typeof(identity -> 'origin') is distinct from 'string'
    or jsonb_typeof(p_document -> 'vigorByLevel') is distinct from 'object'
    or jsonb_typeof(marked) is distinct from 'object'
    or coalesce(marked ->> 'form', '') not in ('normal','bat','controlled','frenzy')
    or not coalesce(marked -> 'entityAttribute' = 'null'::jsonb
      or marked ->> 'entityAttribute' in ('FOR','AGI','VIG','INT','SEN','CAR'), false)
    or jsonb_typeof(marked -> 'powers') is distinct from 'array'
    or jsonb_typeof(marked -> 'discounts') is distinct from 'array'
    or coalesce(jsonb_typeof(marked -> 'scenePowers'), 'null') not in ('null','array') then
    raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
  end if;

  perform antaroth_private.validate_pre_nacht_document('nyara', p_schema_version, p_document || '{"nyaraVersion":1}');

  -- Preserve seleções históricas quando revisar um nível ou quando houver arbitragem da mestra.
  if jsonb_array_length(marked -> 'discounts') <> 2
    or exists (
      select from unnest(array['hunger','formLife']) as field(name)
      where case jsonb_typeof(marked -> field.name)
        when 'null' then false
        when 'number' then (marked ->> field.name)::numeric not between 0 and 9007199254740991
          or (marked ->> field.name)::numeric <> trunc((marked ->> field.name)::numeric)
        else true end
    ) or exists (
      select from jsonb_each(p_document -> 'vigorByLevel')
      where key !~ '^([1-9]|1[0-5])$' or case jsonb_typeof(value)
        when 'number' then abs(value::text::numeric) > 9007199254740991
          or value::text::numeric <> trunc(value::text::numeric)
        else true end
    ) or exists (
      select from jsonb_array_elements(marked -> 'powers') as power(value)
      where jsonb_typeof(value) <> 'string' or not (value #>> '{}' = any(power_ids))
    ) or exists (
      select from jsonb_array_elements(marked -> 'powers') as power(value)
      group by value having count(*) > 1
    ) or exists (
      select from jsonb_array_elements(marked -> 'discounts') as discount(value)
      where value <> 'null'::jsonb
        and (jsonb_typeof(value) <> 'string' or not (value #>> '{}' = any(power_ids)))
    ) or exists (
      select from jsonb_array_elements(coalesce(nullif(marked -> 'scenePowers', 'null'::jsonb), '[]'::jsonb)) as scene(value)
      group by value having count(*) > 1 or value not in ('"imperceptivel"'::jsonb,'"avatar"'::jsonb)
    ) then
    raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
  end if;
end
$validate$;

create function antaroth_private.has_sheet_content(p_document jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $content$
declare
  marked jsonb := p_document -> 'marked';
begin
  if p_document -> 'nachtVersion' = '1'::jsonb
    and not p_document ?| array['eblisVersion','nyaraVersion','lexohVersion','luccisVersion','beckyVersion'] then
    return antaroth_private.has_pre_nacht_content(p_document)
      or p_document #>> '{identity,player}' ~ '[^[:space:]]'
      or p_document #>> '{identity,origin}' ~ '[^[:space:]]'
      or p_document -> 'vigorByLevel' <> '{}'::jsonb
      or marked -> 'hunger' <> 'null'::jsonb
      or marked -> 'powers' <> '[]'::jsonb
      or marked -> 'discounts' <> '[null,null]'::jsonb
      or marked ->> 'form' <> 'normal'
      or marked -> 'formLife' <> 'null'::jsonb
      or marked -> 'entityAttribute' <> 'null'::jsonb
      or coalesce(nullif(marked -> 'scenePowers', 'null'::jsonb) <> '[]'::jsonb, false);
  end if;
  return antaroth_private.has_pre_nacht_content(p_document);
end
$content$;

revoke all on function antaroth_private.validate_document(text, integer, jsonb),
  antaroth_private.has_sheet_content(jsonb) from public, anon, authenticated, service_role;
grant execute on function antaroth_private.validate_document(text, integer, jsonb),
  antaroth_private.has_sheet_content(jsonb) to antaroth_sync_writer;

-- Observatório e Comunicações já usam as concessões e titularidades vigentes.
-- Os RPCs públicos, suas ACLs e os conjuntos das assinaturas antigas permanecem.
commit;
