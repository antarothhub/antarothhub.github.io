begin;

-- Os metadados identificam todas as fichas ainda autorizadas. O cliente só
-- reutiliza uma projeção da sessão quando sua revisão corresponde à resposta.
-- Delimite o corpo para a CLI 2.111.0 não encerrar o bloco no END do CASE.
create function public.antaroth_observe_sheets(p_character_ids text[], p_known_revisions jsonb)
returns table (
  character_id text, revision bigint, schema_version integer, document jsonb, updated_at timestamptz,
  unchanged boolean
)
language sql stable security invoker set search_path = ''
as $body$
  select sheet.character_id, sheet.revision, sheet.schema_version,
    case when matched.unchanged then null else sheet.document end, sheet.updated_at, matched.unchanged
  from antaroth_private.observatory_sheets() as sheet
  cross join lateral (
    select sheet.revision > 0 and coalesce(
      p_known_revisions -> sheet.character_id =
        jsonb_build_array(sheet.revision, sheet.schema_version, sheet.updated_at),
      false
    ) as unchanged
  ) as matched
  where sheet.character_id = any(p_character_ids);
$body$;

revoke all on function public.antaroth_observe_sheets(text[], jsonb) from public, anon, authenticated, service_role;
grant execute on function public.antaroth_observe_sheets(text[], jsonb) to authenticated;

commit;
