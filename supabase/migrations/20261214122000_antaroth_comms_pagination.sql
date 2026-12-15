begin;

-- Mantém os contratos publicados de histórico e caixa completos. A paginação
-- usa as mesmas políticas e nunca transfere conteúdo ou recibos de outra conta.
create index comms_receipts_unread_recipient
  on antaroth_private.comms_receipts (recipient_id, character_id)
  where read_at is null;

create function antaroth_private.comms_history_page(p_page integer, p_known text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  actor uuid := antaroth_private.observatory_actor();
  page_size constant integer := 20;
  page_rows jsonb;
  has_more boolean;
  payload jsonb;
  tag text;
begin
  if actor is null then raise exception using errcode = '42501', message = 'COMMS_FORBIDDEN'; end if;
  if p_page is null or p_page < 1 then
    raise exception using errcode = '22023', message = 'COMMS_INVALID_PAGE';
  end if;

  select coalesce(pg_catalog.jsonb_agg(antaroth_private.comms_sent_message(sent)
    order by sent.pinned desc, sent.created_at desc, sent.id), '[]'::jsonb)
  into page_rows
  from (
    select message.*
    from antaroth_private.comms_messages as message
    where message.sender_id = actor
    order by message.pinned desc, message.created_at desc, message.id
    limit page_size + 1 offset (p_page::bigint - 1) * page_size
  ) as sent;

  has_more := pg_catalog.jsonb_array_length(page_rows) > page_size;
  if has_more then page_rows := page_rows - page_size; end if;
  payload := pg_catalog.jsonb_build_object('page', p_page, 'messages', page_rows,
    'has_more', has_more, 'audience', antaroth_private.comms_audience());
  tag := pg_catalog.md5(payload::text);
  if tag = p_known then
    return pg_catalog.jsonb_build_object('tag', tag, 'unchanged', true);
  end if;
  return payload || pg_catalog.jsonb_build_object('tag', tag);
end
$$;

create function antaroth_private.comms_inbox_page(p_character_id text, p_page integer, p_known text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  actor uuid := antaroth_private.comms_session_actor();
  page_size constant integer := 20;
  page_rows jsonb := '[]'::jsonb;
  unread bigint;
  newest_unread timestamptz;
  has_more boolean;
  payload jsonb;
  tag text;
begin
  if actor is null or not exists (
    select 1 from public.antaroth_sheets as sheet
    where sheet.character_id = p_character_id and sheet.owner_id = actor
  ) then raise exception using errcode = '42501', message = 'COMMS_FORBIDDEN'; end if;
  if p_page is null or p_page < 0 then
    raise exception using errcode = '22023', message = 'COMMS_INVALID_PAGE';
  end if;

  select count(*), max(message.created_at) into unread, newest_unread
  from antaroth_private.comms_receipts as receipt
  join antaroth_private.comms_messages as message on message.id = receipt.message_id
  where receipt.character_id = p_character_id and receipt.recipient_id = actor and receipt.read_at is null;

  -- A caixa fechada solicita apenas os indicadores, sem mensagens.
  if p_page > 0 then
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id', message.id, 'kind', message.kind, 'body', message.body,
      'recipient', message.recipient, 'created_at', message.created_at,
      'pinned', message.pinned, 'read_at', message.read_at
    ) order by message.pinned desc, message.created_at desc, message.id), '[]'::jsonb)
    into page_rows
    from (
      select message.id, message.kind, message.body, message.recipient,
        message.created_at, message.pinned, receipt.read_at
      from antaroth_private.comms_receipts as receipt
      join antaroth_private.comms_messages as message on message.id = receipt.message_id
      where receipt.character_id = p_character_id and receipt.recipient_id = actor
      order by message.pinned desc, message.created_at desc, message.id
      limit page_size + 1 offset (p_page::bigint - 1) * page_size
    ) as message;
  end if;

  has_more := pg_catalog.jsonb_array_length(page_rows) > page_size;
  if has_more then page_rows := page_rows - page_size; end if;
  payload := pg_catalog.jsonb_build_object('page', p_page, 'messages', page_rows,
    'has_more', has_more, 'unread', unread, 'newest_unread', newest_unread);
  tag := pg_catalog.md5(payload::text);
  if tag = p_known then
    return pg_catalog.jsonb_build_object('tag', tag, 'unchanged', true);
  end if;
  return payload || pg_catalog.jsonb_build_object('tag', tag);
end
$$;

-- As novas funções privadas assumem o mesmo papel restrito dos RPCs existentes.
do $owner$
declare
  executor name := session_user;
  temporary_role boolean := not pg_has_role(executor, 'antaroth_comms_agent', 'SET');
begin
  if current_user <> executor or has_schema_privilege('antaroth_comms_agent', 'antaroth_private', 'CREATE') then
    raise exception 'Confira a sessão administrativa e os privilégios do papel de Comunicações.';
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
  alter function antaroth_private.comms_history_page(integer, text) owner to antaroth_comms_agent;
  alter function antaroth_private.comms_inbox_page(text, integer, text) owner to antaroth_comms_agent;
  set local role antaroth_comms_agent;
  revoke all on function antaroth_private.comms_history_page(integer, text),
    antaroth_private.comms_inbox_page(text, integer, text) from public, anon, authenticated, service_role;
  grant execute on function antaroth_private.comms_history_page(integer, text),
    antaroth_private.comms_inbox_page(text, integer, text) to authenticated;
  reset role;
  revoke create on schema antaroth_private from antaroth_comms_agent;
  if temporary_role then
    execute format('REVOKE antaroth_comms_agent FROM %I GRANTED BY %I', executor, executor);
  end if;
end
$owner$;

create function public.antaroth_comms_history_page(p_page integer, p_known text)
returns jsonb language sql stable security invoker set search_path = ''
begin atomic select antaroth_private.comms_history_page(p_page, p_known); end;

create function public.antaroth_comms_inbox_page(p_character_id text, p_page integer, p_known text)
returns jsonb language sql stable security invoker set search_path = ''
begin atomic select antaroth_private.comms_inbox_page(p_character_id, p_page, p_known); end;

revoke all on function public.antaroth_comms_history_page(integer, text),
  public.antaroth_comms_inbox_page(text, integer, text) from public, anon, authenticated, service_role;
grant execute on function public.antaroth_comms_history_page(integer, text),
  public.antaroth_comms_inbox_page(text, integer, text) to authenticated;

commit;
