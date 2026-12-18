"""Ensaio da migração v18 pela CLI 2.111.0 em ambiente descartável."""
import json
import os
from pathlib import Path
from secrets import token_hex
from shutil import copytree
from subprocess import check_output, run
from tempfile import TemporaryDirectory
import unittest

from test_becky_integration import new_becky
from test_comunicacoes_api import message, rpc
from test_luccis_integration import luccis
from test_observatorio_api import OBSERVE, OBSERVER_IDENTIFIER, WRITE, synthetic_sheets, write_payload
from test_supabase_cli_rollout import ROLE_MEMBERSHIP, SNAPSHOT_TABLES
from test_supabase_pilot import Fixture, ROOT

VERSION = "20261218190000"
PREDECESSOR = "20261217190000"
ACTIVATION = ROOT / "docs/ativacao-zayn"
CLI = os.getenv("ANTAROTH_TEST_SUPABASE_CLI")


def setup_v17(db):
    nacht = json.loads(check_output(["node", "--input-type=module", "-e",
        "import { newNacht } from './js/nacht-rules.js'; console.log(JSON.stringify(newNacht()));"], cwd=ROOT))
    documents = {**synthetic_sheets(), "luccis": luccis(), "becky": new_becky(), "nacht": nacht}
    observer, password = db.create_confirmed_user(OBSERVER_IDENTIFIER)
    db.sql(f"insert into antaroth_private.observatory_operator(user_id) values ('{observer}');")
    tokens = {}
    for id, doc in documents.items():
        email = id + "@antaroth.invalid"
        owner, secret = db.create_confirmed_user(email)
        db.sql(f"""
            update public.antaroth_sheets set owner_id = '{owner}', access_enabled = true where character_id = '{id}';
            insert into antaroth_private.sheet_read_grants (reader_id, character_id) values ('{observer}', '{id}');
        """)
        doc["notes"] = "Registro v17 · " + id
        tokens[id] = db.login(email, secret)[1]["access_token"]
        status, response = db.api(WRITE, "POST", write_payload(id, doc), tokens[id])
        if status != 200 or response["revision"] != 1:
            raise AssertionError(response)
    return password, tokens, documents


def snapshot(db):
    return db.sql("\n".join(
        f"select count(*) || ':' || coalesce(md5(string_agg(body,'' order by body)), '') "
        f"from (select to_jsonb(t)::text as body from {table} t {condition}) rows;"
        for table in SNAPSHOT_TABLES
        for condition in ["where character_id <> 'zayn'" if table == "public.antaroth_sheets" else ""]
    ))


@unittest.skipUnless(CLI, "Informe a CLI Supabase 2.111.0.")
class ZaynActivationTest(unittest.TestCase):
    def test_cli_release_and_old_clients(self):
        environment = {"PATH": os.environ["PATH"], "LANG": "C.UTF-8"}
        self.assertEqual(run([CLI, "--version"], env=environment, check=True,
                             text=True, capture_output=True).stdout.strip(), "2.111.0")
        with Fixture(through=PREDECESSOR, tcp=True) as db, TemporaryDirectory(prefix="antaroth-cli-zayn-") as stage:
            copytree(ROOT / "supabase/migrations", Path(stage) / "supabase/migrations")
            password, tokens, documents = setup_v17(db)
            alice = db.login(OBSERVER_IDENTIFIER, password)[1]["access_token"]
            zayn_email = "zayn@antaroth.invalid"
            _, secret = db.create_confirmed_user(zayn_email)
            zayn = db.login(zayn_email, secret)[1]["access_token"]
            status, sent = rpc(db, "send", message("general", "Comunicado anterior", audience=sorted(documents)), alice)
            self.assertEqual(status, 200, sent)
            self.assertEqual(rpc(db, "read", {"p_character_id": "eblis", "p_id": sent["id"]}, tokens["eblis"])[0], 200)
            old_inbox = rpc(db, "inbox", {"p_character_id": "eblis"}, tokens["eblis"])
            requests = [{}, {"p_include_becky": True}, {"p_character_ids": list(documents)}]
            old_watch = [db.api(OBSERVE, "POST", args, alice) for args in requests]
            before = snapshot(db)
            prior_verification = db.sql("", "-f", ACTIVATION / "verificar.sql")
            self.assertEqual(prior_verification.splitlines()[-1], "t|f|f")
            db_password = token_hex(16)
            db.sql(f"""
                alter table supabase_migrations.schema_migrations add column statements text[];
                create role fixture_grantor nologin;
                create role fixture_executor login createrole createdb password '{db_password}';
                grant antaroth_comms_agent to fixture_grantor with admin true;
                set role fixture_grantor;
                grant antaroth_comms_agent to fixture_executor with
                  admin true, inherit false, set false granted by fixture_grantor;
                reset role;
                grant create on database postgres to fixture_executor;
                alter schema supabase_migrations owner to fixture_executor;
                alter table supabase_migrations.schema_migrations owner to fixture_executor;
                alter schema antaroth_private owner to fixture_executor;
                alter table public.antaroth_sheets owner to fixture_executor;
                alter function antaroth_private.validate_document(text,integer,jsonb) owner to fixture_executor;
                alter function antaroth_private.has_sheet_content(jsonb) owner to fixture_executor;
            """)
            membership = db.sql(ROLE_MEMBERSHIP)
            uri = f"postgresql://fixture_executor:{db_password}@127.0.0.1:{db.ports['postgres']}/postgres?sslmode=disable"
            command = [CLI, "db", "push", "--db-url", uri, "--yes"]
            dry = run(command + ["--dry-run"], cwd=stage, env=environment, capture_output=True, text=True, timeout=60)
            self.assertEqual(dry.returncode, 0, dry.stdout + dry.stderr)
            self.assertIn(VERSION, dry.stdout + dry.stderr)
            self.assertNotIn(PREDECESSOR + "_antaroth", dry.stdout + dry.stderr)
            applied = run(command, cwd=stage, env=environment, capture_output=True, text=True, timeout=60)
            self.assertEqual(applied.returncode, 0, applied.stdout + applied.stderr)
            self.assertEqual(db.sql("select max(version) from supabase_migrations.schema_migrations"), VERSION)
            self.assertEqual(db.sql(ROLE_MEMBERSHIP), membership)
            self.assertEqual(snapshot(db), before)
            self.assertEqual(db.sql("", "-f", ACTIVATION / "verificar.sql").splitlines()[-1], "t|f|f")
            db.sql("", "-f", ACTIVATION / "vincular.sql")
            self.assertEqual(db.sql("", "-f", ACTIVATION / "verificar.sql").splitlines()[-1], "t|t|t")
            self.assertEqual([db.api(OBSERVE, "POST", args, alice) for args in requests], old_watch)
            self.assertEqual(rpc(db, "inbox", {"p_character_id": "eblis"}, tokens["eblis"]), old_inbox)
            status, window = db.api(OBSERVE, "POST",
                {"p_character_ids": list(documents) + ["zayn"], "p_known_revisions": {}}, alice)
            self.assertEqual(status, 200, window)
            self.assertEqual({row["character_id"] for row in window}, set(documents) | {"zayn"})
            for id, credential in {**tokens, "zayn": zayn}.items():
                status, rows = db.api("/rest/v1/antaroth_sheets?select=character_id", token=credential)
                self.assertEqual((status, rows), (200, [{"character_id": id}]))
