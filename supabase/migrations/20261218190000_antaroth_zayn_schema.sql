-- Prepara Zayn com a ficha vazia, sem titular e sem concessões.
begin;

alter table public.antaroth_sheets drop constraint antaroth_sheets_character_id_check;
alter table public.antaroth_sheets add constraint antaroth_sheets_character_id_check
  check (character_id in ('eblis','nacht','nyara','luccis','lexoh','becky','zayn'));
insert into public.antaroth_sheets (character_id) values ('zayn');

alter function antaroth_private.validate_document(text,integer,jsonb) rename to validate_pre_zayn_document;
alter function antaroth_private.has_sheet_content(jsonb) rename to has_pre_zayn_content;

create function antaroth_private.validate_document(p_character_id text, p_schema_version integer, p_document jsonb)
returns void language plpgsql immutable set search_path = ''
as $validate$
declare
  class_data jsonb := p_document -> 'cartomante';
  art jsonb := p_document -> 'cardArt';
  art_entry record;
  art_url text;
  art_parts text[];
  art_bytes bytea;
  art_size integer;
  art_total integer := 0;
  identity jsonb := p_document -> 'identity';
begin
  if p_character_id is distinct from 'zayn' then
    if p_document ? 'zaynVersion' then
      raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
    end if;
    perform antaroth_private.validate_pre_zayn_document(p_character_id, p_schema_version, p_document);
    return;
  end if;
  if p_schema_version is distinct from 1 then
    raise exception using errcode = '22023', message = 'UNSUPPORTED_SHEET_SCHEMA';
  end if;
  if jsonb_typeof(p_document) is distinct from 'object' or p_document -> 'zaynVersion' is distinct from '1'::jsonb
    or p_document ?| array['eblisVersion','nyaraVersion','lexohVersion','luccisVersion','beckyVersion','nachtVersion']
    or jsonb_typeof(identity -> 'player') is distinct from 'string'
    or jsonb_typeof(identity -> 'origin') is distinct from 'string'
    or jsonb_typeof(p_document -> 'vigorByLevel') is distinct from 'object'
    or jsonb_typeof(art) is distinct from 'object'
    or jsonb_typeof(class_data -> 'active') is distinct from 'array'
    or jsonb_typeof(class_data -> 'uses') is distinct from 'object'
    or jsonb_typeof(class_data -> 'whispers') is distinct from 'number'
    or jsonb_typeof(class_data -> 'fortuneUsed') is distinct from 'boolean'
    or jsonb_typeof(class_data -> 'dice') is distinct from 'array' then
    raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
  end if;
  perform antaroth_private.validate_pre_zayn_document('nyara', p_schema_version, p_document || '{"nyaraVersion":1}');

  -- As versões anteriores guardavam somente um JPEG de até 6 KiB.
  for art_entry in select key, value from jsonb_each(art) loop
    if art_entry.key !~ '^[a-z][a-z0-9-]{0,63}$' or art_entry.key in ('constructor','prototype') then
      raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
    end if;
    if jsonb_typeof(art_entry.value) = 'string' then
      art_url := art_entry.value #>> '{}';
    elsif jsonb_typeof(art_entry.value) = 'object'
      and art_entry.value ->> 'mode' in ('illustration', 'full')
      and jsonb_typeof(art_entry.value -> 'url') = 'string' then
      art_url := art_entry.value ->> 'url';
    else
      raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
    end if;
    if length(art_url) > 44000 then
      raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
    end if;
    art_parts := regexp_match(art_url, '^data:image/(jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$');
    if art_parts is null or length(art_parts[2]) % 4 <> 0 then
      raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
    end if;
    art_bytes := decode(art_parts[2], 'base64');
    art_size := octet_length(art_bytes);
    art_total := art_total + art_size;
    if art_size > 32768 or art_total > 147456
      or (jsonb_typeof(art_entry.value) = 'string' and (art_size > 6144 or art_parts[1] <> 'jpeg')) then
      raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
    end if;
    if art_parts[1] = 'jpeg' then
      if substring(art_bytes for 3) <> decode('ffd8ff','hex') or right(encode(art_bytes,'hex'),4) <> 'ffd9' then
        raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
      end if;
    else
      if art_size < 12 or substring(art_bytes for 4) <> convert_to('RIFF','UTF8')
        or substring(art_bytes from 9 for 4) <> convert_to('WEBP','UTF8') then
        raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
      end if;
      if get_byte(art_bytes,4)::bigint + get_byte(art_bytes,5) * 256 + get_byte(art_bytes,6) * 65536
        + get_byte(art_bytes,7)::bigint * 16777216 <> art_size - 8 then
        raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
      end if;
    end if;
  end loop;

  if exists (
    select from jsonb_array_elements(p_document -> 'entries') as entry(value)
    where value ? 'runeBag' and (value ->> 'kind' <> 'item' or jsonb_typeof(value -> 'runeBag') <> 'boolean')
  ) or exists (
    select from jsonb_each(p_document -> 'vigorByLevel')
    where key !~ '^([1-9]|1[0-5])$' or case jsonb_typeof(value)
      when 'number' then abs(value::text::numeric) > 9007199254740991 or value::text::numeric <> trunc(value::text::numeric)
      else true end
  ) or exists (
    select from jsonb_array_elements(class_data -> 'active') as active(value)
    group by value having count(*) > 1 or jsonb_typeof(value) <> 'string' or (value #>> '{}') !~ '^[a-z][a-z0-9-]{0,63}$' or (value #>> '{}') in ('constructor','prototype')
  ) or (class_data ->> 'whispers')::numeric not between 0 and 9007199254740991
  or (class_data ->> 'whispers')::numeric <> trunc((class_data ->> 'whispers')::numeric)
  or exists (
    select from jsonb_each(class_data -> 'uses')
    where key !~ '^[a-z][a-z0-9-]{0,63}$' or key in ('constructor','prototype') or case jsonb_typeof(value)
      when 'number' then value::text::numeric not between 0 and 9007199254740991
        or value::text::numeric <> trunc(value::text::numeric)
      else true end
  ) or jsonb_array_length(class_data -> 'dice') > 3 or exists (
    select from jsonb_array_elements(class_data -> 'dice') as die(value)
    where jsonb_typeof(value -> 'used') is distinct from 'boolean' or case jsonb_typeof(value -> 'value')
      when 'number' then (value ->> 'value')::numeric not between 1 and 8
        or (value ->> 'value')::numeric <> trunc((value ->> 'value')::numeric)
      else true end
  ) then
    raise exception using errcode = '22023', message = 'INVALID_SHEET_DOCUMENT';
  end if;
end
$validate$;

create function antaroth_private.has_sheet_content(p_document jsonb)
returns boolean language plpgsql immutable set search_path = ''
as $content$
begin
  if p_document -> 'zaynVersion' = '1'::jsonb then
    return antaroth_private.has_pre_zayn_content(p_document)
      or p_document #>> '{identity,player}' ~ '[^[:space:]]'
      or p_document #>> '{identity,origin}' ~ '[^[:space:]]'
      or p_document -> 'vigorByLevel' <> '{}'::jsonb
      or p_document -> 'cardArt' <> '{}'::jsonb
      or p_document #> '{cartomante,active}' <> '[]'::jsonb
      or p_document #> '{cartomante,uses}' <> '{}'::jsonb
      or p_document #> '{cartomante,whispers}' <> '0'::jsonb
      or p_document #> '{cartomante,fortuneUsed}' = 'true'::jsonb
      or p_document #> '{cartomante,dice}' <> '[]'::jsonb;
  end if;
  return antaroth_private.has_pre_zayn_content(p_document);
end
$content$;

revoke all on function antaroth_private.validate_document(text, integer, jsonb),
  antaroth_private.has_sheet_content(jsonb) from public, anon, authenticated, service_role;
grant execute on function antaroth_private.validate_document(text, integer, jsonb),
  antaroth_private.has_sheet_content(jsonb) to antaroth_sync_writer;

-- Use o proprietário vigente para manter o papel e as ACLs de Comunicações.
do $owner$
declare
  executor name := session_user;
  temporary_role boolean := not pg_has_role(executor, 'antaroth_comms_agent', 'SET');
begin
  if current_user <> executor
    or has_schema_privilege('antaroth_comms_agent', 'antaroth_private', 'CREATE')
    or not exists (
      select from pg_proc
      where oid = 'antaroth_private.comms_send(uuid,text,text,text,text[])'::regprocedure
        and proowner = 'antaroth_comms_agent'::regrole
    ) then
    raise exception 'Confira a sessão administrativa e os privilégios de Comunicações.';
  end if;
  if temporary_role then
    if exists (select from pg_auth_members where roleid = 'antaroth_comms_agent'::regrole
      and member = executor::regrole and grantor = executor::regrole) then
      raise exception 'A concessão temporária substituiria uma associação existente.';
    end if;
    execute format('GRANT antaroth_comms_agent TO %I WITH INHERIT FALSE, SET TRUE, ADMIN FALSE GRANTED BY %I',
      executor, executor);
  end if;
  grant create on schema antaroth_private to antaroth_comms_agent;
  set local role antaroth_comms_agent;
  execute $definition$
create or replace function antaroth_private.comms_send(
  p_id uuid, p_kind text, p_body text, p_recipient text, p_expected_audience text[] default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $comms$
declare
  actor uuid := antaroth_private.observatory_actor();
  message antaroth_private.comms_messages;
  content text := pg_catalog.regexp_replace(p_body, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  created_id uuid;
  expected text[];
  delivered text[];
begin
  if actor is null then
    raise exception using errcode = '42501', message = 'COMMS_FORBIDDEN';
  end if;
  if p_id is null or p_kind is null or p_kind not in ('general', 'individual', 'reminder')
     or content is null or char_length(content) not between 1 and 360
     or (p_kind = 'individual' and p_recipient is null) or (p_kind = 'general' and p_recipient is not null) then
    raise exception using errcode = '22023', message = 'COMMS_INVALID_MESSAGE';
  end if;

  if p_recipient is null then
    if p_expected_audience is null or cardinality(p_expected_audience) = 0 then
      raise exception using errcode = '22023', message = 'COMMS_EXPECTED_AUDIENCE_REQUIRED';
    end if;
    select array_agg(target order by target) into expected from unnest(p_expected_audience) as target;
  end if;
  if p_recipient is not null and p_recipient not in ('eblis', 'nyara', 'lexoh', 'nacht', 'becky', 'luccis', 'zayn') then
    raise exception using errcode = '42501', message = 'COMMS_RECIPIENT_UNAVAILABLE';
  end if;

  insert into antaroth_private.comms_messages (id, sender_id, kind, body, recipient)
  values (p_id, actor, p_kind, content, p_recipient)
  on conflict (id) do nothing
  returning id into created_id;

  if created_id is not null then
    with delivery as (
      insert into antaroth_private.comms_receipts (message_id, sender_id, character_id, recipient_id)
      select p_id, actor, sheet.character_id, sheet.owner_id
      from public.antaroth_sheets as sheet
      where p_recipient is null or sheet.character_id = p_recipient
      returning character_id
    )
    select array_agg(character_id order by character_id) into delivered from delivery;
    if p_recipient is not null and delivered is null then
      raise exception using errcode = '42501', message = 'COMMS_RECIPIENT_UNAVAILABLE';
    end if;
  end if;

  select * into message from antaroth_private.comms_messages as sent
  where sent.id = p_id and sent.sender_id = actor;
  if not found or message.kind is distinct from p_kind or message.body is distinct from content
     or message.recipient is distinct from p_recipient then
    raise exception using errcode = '23505', message = 'COMMS_OPERATION_ID_REUSED';
  end if;
  if p_recipient is null then
    if created_id is null then
      select array_agg(receipt.character_id order by receipt.character_id) into delivered
      from antaroth_private.comms_receipts as receipt where receipt.message_id = p_id;
    end if;
    if delivered is distinct from expected then
      raise exception using errcode = '23505', message = 'COMMS_AUDIENCE_CHANGED';
    end if;
  end if;
  return antaroth_private.comms_sent_message(message);
end
$comms$
  $definition$;
  reset role;
  revoke create on schema antaroth_private from antaroth_comms_agent;
  if temporary_role then
    execute format('REVOKE antaroth_comms_agent FROM %I GRANTED BY %I', executor, executor);
  end if;
end
$owner$;

commit;
