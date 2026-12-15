-- Execute o bloco inteiro em sessão administrativa autorizada.
-- Inventário do catálogo. Nenhuma tabela de fichas, mensagens ou contas é lida.
begin read only;
set local search_path = pg_catalog;

select version, name
from supabase_migrations.schema_migrations
order by version;

-- Esquemas permitidos pelo PostgreSQL. Confirme separadamente a lista no painel da Data API.
select n.nspname as esquema, r.rolname as papel,
  has_schema_privilege(r.oid, n.oid, 'USAGE') as uso,
  has_schema_privilege(r.oid, n.oid, 'CREATE') as criacao
from pg_namespace n
cross join pg_roles r
where n.nspname in ('public', 'antaroth_private')
  and (r.rolname in ('anon', 'authenticated', 'service_role') or r.rolname like 'antaroth_%')
order by 1, 2;

select p.oid::regprocedure::text as assinatura, owner.rolname as dono,
  p.prosecdef as security_definer, p.proconfig as configuracao,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_executa,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as autenticado_executa,
  has_function_privilege('authenticated', p.oid, 'EXECUTE WITH GRANT OPTION') as autenticado_delega,
  has_function_privilege('service_role', p.oid, 'EXECUTE') as servico_executa,
  exists (
    select from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
    where acl.grantee = 0 and acl.privilege_type = 'EXECUTE'
  ) as public_executa,
  p.proacl as acl
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
join pg_roles owner on owner.oid = p.proowner
where p.prokind = 'f'
  and ((n.nspname = 'public' and p.proname like 'antaroth_%') or n.nspname = 'antaroth_private')
order by 1;

-- Inclui privilégios por coluna, que não aparecem numa checagem apenas de tabela.
select n.nspname as esquema, c.relname as relacao, c.relrowsecurity as rls, c.relforcerowsecurity as rls_forcada,
  r.rolname as papel,
  has_any_column_privilege(r.oid, c.oid, 'SELECT') as le_coluna,
  has_any_column_privilege(r.oid, c.oid, 'INSERT') as insere_coluna,
  has_any_column_privilege(r.oid, c.oid, 'UPDATE') as atualiza_coluna,
  has_table_privilege(r.oid, c.oid, 'DELETE') as apaga,
  has_table_privilege(r.oid, c.oid, 'TRUNCATE') as trunca
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
cross join pg_roles r
where c.relkind in ('r', 'p', 'v', 'm')
  and ((n.nspname = 'public' and c.relname like 'antaroth_%') or n.nspname = 'antaroth_private')
  and (r.rolname in ('anon', 'authenticated', 'service_role') or r.rolname like 'antaroth_%')
order by 1, 2, 5;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where (schemaname = 'public' and tablename like 'antaroth_%') or schemaname = 'antaroth_private'
order by 1, 2, 3;

select rolname, rolcanlogin, rolinherit, rolsuper, rolbypassrls
from pg_roles
where rolname like 'antaroth_%'
order by 1;

select parent.rolname as papel, member.rolname as membro, membership.admin_option,
  membership.inherit_option, membership.set_option
from pg_auth_members membership
join pg_roles parent on parent.oid = membership.roleid
join pg_roles member on member.oid = membership.member
where parent.rolname like 'antaroth_%' or member.rolname like 'antaroth_%'
order by 1, 2;

rollback;
