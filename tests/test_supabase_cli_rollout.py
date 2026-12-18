"""Exercita db push da CLI de implantação em PostgreSQL descartável."""
from os import environ
from pathlib import Path
from secrets import token_hex
from shutil import copy2
from subprocess import run
from tempfile import TemporaryDirectory
import unittest

from test_comunicacoes_api import message, rpc
from test_observatorio_api import OBSERVE, OBSERVER_IDENTIFIER, prepare_observatory
from test_supabase_pilot import Fixture, ROOT, wait_for


CLI = environ.get("ANTAROTH_TEST_SUPABASE_CLI")
MIGRATIONS = ROOT / "supabase/migrations"
STAGES = ("20261214120000", "20261214121000", "20261214122000")
ROLE_MEMBERSHIP = """
    select grantor::regrole::text, admin_option, inherit_option, set_option
    from pg_auth_members where member = 'fixture_executor'::regrole
      and roleid = 'antaroth_comms_agent'::regrole
    order by 1
"""
SNAPSHOT_TABLES = (
    "public.antaroth_sheets", "public.antaroth_sheet_versions", "antaroth_private.sheet_transfers",
    "antaroth_private.sheet_read_grants", "antaroth_private.observatory_operator",
    "antaroth_private.comms_messages", "antaroth_private.comms_receipts", "auth.users", "auth.identities",
)


@unittest.skipUnless(CLI, "Indique ANTAROTH_TEST_SUPABASE_CLI para testar a CLI de implantação.")
class SupabaseCliRolloutTest(unittest.TestCase):
    def setUp(self):
        self.cli_env = {"PATH": environ["PATH"], "LANG": "C.UTF-8"}
        version = run([CLI, "--version"], env=self.cli_env, capture_output=True, text=True, timeout=20)
        self.assertEqual((version.returncode, version.stdout.strip()), (0, "2.111.0"))

    def cli_push(self, db, workdir, role, password):
        uri = f"postgresql://{role}:{password}@127.0.0.1:{db.ports['postgres']}/postgres?sslmode=disable"
        result = run([CLI, "db", "push", "--db-url", uri, "--yes"], cwd=workdir,
                     env=self.cli_env, text=True, capture_output=True, timeout=60)
        output = result.stdout + result.stderr
        self.assertEqual(result.returncode, 0, output)
        return tuple(line.split("Applying migration ", 1)[1].split("_", 1)[0]
                     for line in output.splitlines() if "Applying migration " in line)

    def test_complete_rollout_from_published_baseline(self):
        self.rollout("20261213153248", STAGES)

    def test_resumes_after_the_applied_scope_migration(self):
        self.rollout(STAGES[0], STAGES[1:])

    def rollout(self, through, expected):
        with Fixture(through=through, tcp=True) as db, TemporaryDirectory(prefix="antaroth-cli-") as workdir:
            staged = Path(workdir) / "supabase/migrations"
            staged.mkdir(parents=True)
            for migration in MIGRATIONS.glob("*.sql"):
                if migration.name.split("_", 1)[0] <= STAGES[-1]:
                    copy2(migration, staged / migration.name)
            config = prepare_observatory(db)
            alice = db.login(OBSERVER_IDENTIFIER, config["password"])[1]["access_token"]
            eblis_account = config["players"]["eblis"]
            eblis = db.login(eblis_account["identifier"], eblis_account["password"])[1]["access_token"]
            status, msg = rpc(db, "send", message("individual", "Recado fictício", "eblis"), alice)
            self.assertEqual(status, 200)
            self.assertEqual(rpc(db, "read", {"p_character_id": "eblis", "p_id": msg["id"]}, eblis)[0], 200)

            # Replica o executor hospedado. Sua associação administrativa original
            # permite conceder SET temporariamente sem substituir o concedente.
            password = token_hex(16)
            db.sql(f"""
                alter table supabase_migrations.schema_migrations add column statements text[];
                create role fixture_grantor nologin;
                create role fixture_executor login createrole createdb password '{password}';
                grant antaroth_comms_agent to fixture_grantor with admin true;
                set role fixture_grantor;
                grant antaroth_comms_agent to fixture_executor with
                    admin true, inherit false, set false granted by fixture_grantor;
                reset role;
                grant create on database postgres to fixture_executor;
                grant create on schema public to fixture_executor;
                alter schema antaroth_private owner to fixture_executor;
                alter table antaroth_private.comms_receipts owner to fixture_executor;
                alter schema supabase_migrations owner to fixture_executor;
                alter table supabase_migrations.schema_migrations owner to fixture_executor;
                alter function public.antaroth_observe_sheets() owner to fixture_executor;
                alter function public.antaroth_observe_sheets(boolean) owner to fixture_executor;
            """)
            membership = db.sql(ROLE_MEMBERSHIP)
            self.assertEqual(membership, "fixture_grantor|t|f|f")
            original_ledger = db.sql("select version from supabase_migrations.schema_migrations order by version;")
            snapshot_sql = "\n".join(
                f"select count(*) || ':' || coalesce(md5(string_agg(body,'' order by body)), '') "
                f"from (select to_jsonb(t)::text as body from {name} t) rows;" for name in SNAPSHOT_TABLES
            )
            original_data = db.sql(snapshot_sql)
            acl_sql = (ROOT / "docs/verificar-permissoes-supabase.sql").read_text()
            original_acl = set(db.sql(acl_sql).splitlines())
            legacy_query = {"p_include_becky": True}
            legacy = db.api(OBSERVE, "POST", legacy_query, alice)
            legacy_inbox = rpc(db, "inbox", {"p_character_id": "eblis"}, eblis)

            self.assertEqual(self.cli_push(db, workdir, "fixture_executor", password), expected)

            ledger = db.sql("select version from supabase_migrations.schema_migrations order by version;")
            self.assertEqual(ledger.splitlines(), original_ledger.splitlines() + list(expected))
            self.assertEqual(db.sql(ROLE_MEMBERSHIP), membership)
            self.assertEqual(db.sql(snapshot_sql), original_data)
            self.assertTrue(original_acl.issubset(db.sql(acl_sql).splitlines()))
            self.assertEqual(self.cli_push(db, workdir, "fixture_executor", password), ())

            query = {"p_character_ids": list(config["players"]), "p_known_revisions": {}}
            db.sql("notify pgrst, 'reload schema';")
            wait_for(lambda: db.api(OBSERVE, "POST", query, alice)[0] == 200)
            self.assertEqual(db.api(OBSERVE, "POST", legacy_query, alice), legacy)
            rows = db.api(OBSERVE, "POST", query, alice)[1]
            self.assertEqual({row["character_id"] for row in rows}, set(config["players"]))
            query["p_known_revisions"] = {
                row["character_id"]: [row["revision"], row["schema_version"], row["updated_at"]] for row in rows
            }
            status, rows = db.api(OBSERVE, "POST", query, alice)
            self.assertEqual(status, 200)
            self.assertTrue(rows and all(row["unchanged"] and row["document"] is None for row in rows))
            self.assertEqual(db.api(OBSERVE, "POST", query, eblis)[0], 403)
            self.assertEqual(db.api(OBSERVE, "POST", query)[0], 401)
            self.assertEqual(rpc(db, "inbox", {"p_character_id": "eblis"}, eblis), legacy_inbox)
            inbox_query = {"p_character_id": "eblis", "p_page": 1, "p_known": None}
            status, inbox = rpc(db, "inbox_page", inbox_query, eblis)
            self.assertEqual((status, inbox["messages"], inbox["unread"]), (200, legacy_inbox[1], 0))
            self.assertEqual(rpc(db, "inbox_page", inbox_query, alice)[0], 403)


if __name__ == "__main__":
    unittest.main()
