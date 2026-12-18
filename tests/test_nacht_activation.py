"""Transição v16 para Nacht com PostgreSQL, Supabase Auth, Data API e CLI descartáveis."""
from copy import deepcopy
import json
import os
from pathlib import Path
from secrets import token_hex
from shutil import copy2
from subprocess import CalledProcessError, run
from tempfile import TemporaryDirectory
import unittest
from uuid import UUID

from test_becky_integration import new_becky
from test_comunicacoes_api import message, rpc
from test_luccis_integration import luccis
from test_observatorio_api import HISTORY, OBSERVE, OBSERVER_IDENTIFIER, SHEETS, WRITE, synthetic_sheets, write_payload
from test_supabase_cli_rollout import SNAPSHOT_TABLES
from test_supabase_pilot import Fixture


ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "supabase/migrations"
ACTIVATION = ROOT / "docs/ativacao-nacht"
PREDECESSOR = "20261214122000"
VERSION = "20261217190000"
CLI = os.environ.get("ANTAROTH_TEST_SUPABASE_CLI")
IDENTIFIER = "nacht@antaroth.invalid"


def new_nacht():
    result = run(["node", "--input-type=module", "-e",
                  "import { newNacht } from './js/nacht-rules.js'; console.log(JSON.stringify(newNacht()));"],
                 cwd=ROOT, check=True, text=True, capture_output=True)
    return json.loads(result.stdout)


def snapshot(db):
    return db.sql("\n".join(
        f"select count(*) || ':' || coalesce(md5(string_agg(body,'' order by body)), '') "
        f"from (select to_jsonb(t)::text as body from {table} t) rows;" for table in SNAPSHOT_TABLES
    ))


def verify(db):
    try:
        return db.sql("", "-f", ACTIVATION / "verificar.sql").splitlines()
    except CalledProcessError as error:
        raise AssertionError(error.stderr) from error


def checked_id(db, identifier):
    user, password = db.create_confirmed_user(identifier)
    return UUID(user), db.login(identifier, password)[1]["access_token"]


@unittest.skipUnless(CLI, "Indique ANTAROTH_TEST_SUPABASE_CLI para testar a migração de Nacht.")
class NachtActivationTest(unittest.TestCase):
    def push(self, db, stage, role, password):
        environment = {"PATH": os.environ["PATH"], "LANG": "C.UTF-8"}
        uri = f"postgresql://{role}:{password}@127.0.0.1:{db.ports['postgres']}/postgres?sslmode=disable"
        result = run([CLI, "db", "push", "--db-url", uri, "--yes"], cwd=stage,
                     env=environment, text=True, capture_output=True, timeout=60)
        output = result.stdout + result.stderr
        self.assertEqual(result.returncode, 0, output)
        return [line.split("Applying migration ", 1)[1].split("_", 1)[0]
                for line in output.splitlines() if "Applying migration " in line]

    def test_v16_rollout_preserves_history_and_enforces_six_account_boundaries(self):
        self.assertEqual(run([CLI, "--version"], check=True, text=True, capture_output=True).stdout.strip(), "2.111.0")
        with Fixture(through=PREDECESSOR, tcp=True) as db, TemporaryDirectory(prefix="antaroth-cli-nacht-") as stage:
            staged = Path(stage) / "supabase/migrations"
            staged.mkdir(parents=True)
            for migration in MIGRATIONS.glob("*.sql"):
                if migration.name.split("_", 1)[0] <= VERSION:
                    copy2(migration, staged / migration.name)
            alice_id, alice = checked_id(db, OBSERVER_IDENTIFIER)
            db.sql(f"insert into antaroth_private.observatory_operator (user_id) values ('{alice_id}');")
            previous = {**synthetic_sheets(), "luccis": luccis(), "becky": new_becky()}
            players = {}
            for character, document in previous.items():
                owner, players[character] = checked_id(db, character + "@antaroth.invalid")
                db.sql(f"""
                    update public.antaroth_sheets set owner_id = '{owner}', access_enabled = true
                    where character_id = '{character}' and owner_id is null;
                    insert into antaroth_private.sheet_read_grants (reader_id, character_id) values ('{alice_id}', '{character}');
                """)
                document["notes"] = "Ficha fictícia " + character
                self.assertEqual(db.api(WRITE, "POST", write_payload(character, document), players[character])[1]["revision"], 1)
            _, old_message = rpc(db, "send", message("general", "Registro de cinco destinatários.",
                                                    audience=sorted(previous)), alice)
            self.assertEqual(rpc(db, "read", {"p_character_id": "eblis", "p_id": old_message["id"]}, players["eblis"])[0], 200)
            owner, nacht = checked_id(db, IDENTIFIER)

            password = token_hex(16)
            db.sql(f"""
                alter table supabase_migrations.schema_migrations add column statements text[];
                create role fixture_executor login password '{password}';
                grant create on database postgres to fixture_executor;
                alter schema antaroth_private owner to fixture_executor;
                alter schema supabase_migrations owner to fixture_executor;
                alter table supabase_migrations.schema_migrations owner to fixture_executor;
                alter function antaroth_private.validate_document(text,integer,jsonb) owner to fixture_executor;
                alter function antaroth_private.has_sheet_content(jsonb) owner to fixture_executor;
            """)
            initial_ledger = db.sql("select version from supabase_migrations.schema_migrations order by version;").splitlines()
            initial_data = snapshot(db)
            before = verify(db)
            self.assertEqual(before[-1], "t|f|f")
            public_acl = """
                select p.oid::regprocedure, p.proowner, p.proacl, p.prosecdef, p.proconfig, pg_get_functiondef(p.oid)
                from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'public' and p.proname like 'antaroth_%'
                order by p.oid::regprocedure::text;
            """
            original_public_acl = db.sql(public_acl)
            self.assertEqual(self.push(db, stage, "fixture_executor", password), [VERSION])
            distinct = db.sql("select version from supabase_migrations.schema_migrations order by version;").splitlines()
            self.assertEqual(distinct, initial_ledger + [VERSION])
            self.assertEqual(self.push(db, stage, "fixture_executor", password), [])
            self.assertEqual(snapshot(db), initial_data)
            self.assertEqual(db.sql(public_acl), original_public_acl)
            self.assertEqual(verify(db)[-1], "t|f|f")

            read_all = {"p_character_ids": sorted(previous) + ["nacht"], "p_known_revisions": {}}
            self.assertEqual({row["character_id"] for row in db.api(OBSERVE, "POST", read_all, alice)[1]}, previous.keys())
            db.sql("", "-f", ACTIVATION / "vincular.sql")
            self.assertEqual(verify(db)[-1], "t|t|t")
            self.assertEqual(db.sql("select count(*) from pg_auth_members where roleid = 'antaroth_sync_admin'::regrole "
                                    "and member = 'postgres'::regrole"), "0")
            self.assertEqual(db.sql("select owner_id from public.antaroth_sheets where character_id = 'nacht'"), str(owner))
            with self.assertRaises(CalledProcessError):
                db.sql("", "-f", ACTIVATION / "vincular.sql")

            players["nacht"] = nacht
            for name, token in players.items():
                self.assertEqual(db.api(SHEETS + "?select=character_id", token=token),
                                 (200, [{"character_id": name}]))
                self.assertEqual({row["character_id"] for row in db.api(HISTORY, token=token)[1]},
                                 {name} if name != "nacht" else set())
                self.assertEqual(db.api(OBSERVE, "POST", read_all, token)[0], 403)
                for other in players.keys() - {name}:
                    self.assertEqual(db.api(WRITE, "POST", write_payload(other, new_nacht() if other == "nacht"
                                                                         else previous[other]), token)[0], 403)
                    self.assertEqual(rpc(db, "inbox_page", {"p_character_id": other, "p_page": 1, "p_known": None},
                                         token)[0], 403)
            self.assertEqual(db.api(SHEETS, token=alice), (200, []))
            self.assertEqual(db.api(HISTORY, token=alice), (200, []))
            self.assertEqual(db.api(WRITE, "POST", write_payload("nacht", new_nacht()), alice)[0], 403)
            self.assertEqual(db.api(OBSERVE, "POST", read_all)[0], 401)
            self.assertEqual(db.api(OBSERVE, "POST", read_all, db.admin)[0], 403)

            blank = new_nacht()
            status, error = db.api(WRITE, "POST", write_payload("nacht", blank), nacht)
            self.assertEqual((status, error["message"]), (400, "EMPTY_SHEET_DOCUMENT"))
            model = deepcopy(blank)
            model["resources"].update(level=5, life=8)
            model["marked"].update(hunger=2, powers=["nefasta", "caminhante"], discounts=["caminhante", None])
            malformed = [
                {**model, "beckyVersion": 1},
                {**model, "nachtVersion": 2},
                {**model, "identity": {"player": None, "origin": ""}},
                {**model, "vigorByLevel": {"16": 3}},
                {**model, "marked": {**model["marked"], "hunger": 2.5}},
                {**model, "marked": {**model["marked"], "powers": {"sede": True}}},
                {**model, "marked": {**model["marked"], "powers": ["sede", "sede"]}},
                {**model, "marked": {**model["marked"], "discounts": [42, None]}},
                {**model, "marked": {**model["marked"], "scenePowers": ["avatar", "avatar"]}},
            ]
            for document in malformed:
                status, error = db.api(WRITE, "POST", write_payload("nacht", document), nacht)
                self.assertEqual((status, error["message"]), (400, "INVALID_SHEET_DOCUMENT"))

            # O preenchimento apenas de um recurso da Marcada também cria a primeira revisão.
            first = deepcopy(blank)
            first["marked"]["hunger"] = 0
            operation = write_payload("nacht", first)
            self.assertEqual(db.api(WRITE, "POST", operation, nacht)[1]["revision"], 1)
            self.assertEqual(db.api(WRITE, "POST", operation, nacht)[1]["status"], "replay")
            self.assertEqual(db.api(WRITE, "POST", write_payload("nacht", model), nacht)[1]["status"], "conflict")
            self.assertEqual(db.api(WRITE, "POST", {**write_payload("nacht", model), "p_expected_revision": 1}, nacht)[1]["revision"], 2)
            restore = {**write_payload("nacht", first), "p_expected_revision": 2, "p_reason": "restore"}
            self.assertEqual(db.api(WRITE, "POST", restore, nacht)[1]["revision"], 3)
            history = db.api(HISTORY + "?character_id=eq.nacht&order=revision", token=nacht)[1]
            self.assertEqual([row["reason"] for row in history], ["save", "save", "restore"])
            self.assertEqual(history[0]["document"], history[-1]["document"])

            old = db.api(OBSERVE, "POST", {}, alice)[1]
            self.assertEqual({row["character_id"] for row in old}, previous.keys() - {"becky"})
            old = db.api(OBSERVE, "POST", {"p_include_becky": True}, alice)[1]
            self.assertEqual({row["character_id"] for row in old}, previous.keys())
            status, projected = db.api(OBSERVE, "POST", read_all, alice)
            self.assertEqual(status, 200)
            self.assertEqual({row["character_id"] for row in projected}, players.keys())
            seen = {row["character_id"]: [row["revision"], row["schema_version"], row["updated_at"]] for row in projected}
            self.assertEqual(seen["nacht"][0], 3)
            status, same = db.api(OBSERVE, "POST", dict(read_all, p_known_revisions=seen), alice)
            self.assertEqual(status, 200)
            self.assertTrue(all(row["unchanged"] and row["document"] is None for row in same))

            self.assertEqual(rpc(db, "audience", {}, alice)[1], [{"character_id": name} for name in sorted(players)])
            self.assertEqual(rpc(db, "inbox", {"p_character_id": "nacht"}, nacht), (200, []))
            self.assertEqual(rpc(db, "send", message("general", "Audiência antiga.", audience=sorted(previous)), alice)[0], 409)
            status, broadcast = rpc(db, "send", message("general", "Comunicado para seis.", audience=sorted(players)), alice)
            self.assertEqual(status, 200)
            self.assertEqual(len(broadcast["receipts"]), 6)
            status, individual = rpc(db, "send", message("individual", "Recado privado.", "nacht"), alice)
            self.assertEqual(status, 200)
            for character, token in players.items():
                _, inbox = rpc(db, "inbox_page", {"p_character_id": character, "p_page": 1, "p_known": None}, token)
                expected = {broadcast["id"], individual["id"] if character == "nacht" else old_message["id"]}
                self.assertEqual({row["id"] for row in inbox["messages"]}, expected)
            self.assertEqual(rpc(db, "read", {"p_character_id": "nacht", "p_id": individual["id"]}, nacht)[0], 200)
            self.assertEqual(rpc(db, "read", {"p_character_id": "nacht", "p_id": individual["id"]}, players["eblis"])[0], 403)

            current = verify(db)
            previous_rows = lambda rows: [row for row in rows if row.split("|", 1)[0] in previous]
            self.assertEqual(len(previous_rows(before)), 5)
            self.assertEqual(previous_rows(before), previous_rows(current))


if __name__ == "__main__":
    unittest.main()
