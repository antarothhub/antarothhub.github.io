"""Contrato local da Cartomante com Auth, PostgREST e dados descartáveis."""
from base64 import b64encode
from copy import deepcopy
import json
import os
from pathlib import Path
from subprocess import check_output
import unittest

from test_comunicacoes_api import message, rpc
from test_observatorio_api import OBSERVER_IDENTIFIER, SHEETS, WRITE, write_payload
from test_supabase_pilot import Fixture

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = ROOT / "supabase/migrations/20261218190000_antaroth_zayn_schema.sql"


@unittest.skipUnless(all(os.getenv(name) for name in ("ANTAROTH_PG_BIN", "ANTAROTH_AUTH_BIN", "ANTAROTH_AUTH_MIGRATIONS", "ANTAROTH_DATA_BIN")),
                     "Configure os binários da fixture descartável.")
class ZaynSyncTest(unittest.TestCase):
    def test_image_snapshots_authorization_and_messages(self):
        with Fixture(through="20261217190000") as db:
            acl = """select proacl::text,proowner::text from pg_proc
              where oid = 'antaroth_private.comms_send(uuid,text,text,text,text[])'::regprocedure"""
            old_acl = db.sql(acl)
            db.sql("", "-f", SCHEMA)
            self.assertEqual(db.sql(acl), old_acl)
            self.assertEqual(db.sql("select count(*) from public.antaroth_sheets").strip(), "7")

            accounts = {}
            for name, email in (("zayn", "zayn@antaroth.invalid"), ("eblis", "eblis@antaroth.invalid"),
                                ("alice", OBSERVER_IDENTIFIER)):
                uid, password = db.create_confirmed_user(email)
                _, body = db.login(email, password)
                accounts[name] = (uid, body["access_token"])
            zayn, token = accounts["zayn"]
            alice, observer = accounts["alice"]
            other, outsider = accounts["eblis"]
            db.sql(f"""
              update public.antaroth_sheets set owner_id='{zayn}',access_enabled=true where character_id='zayn';
              update public.antaroth_sheets set owner_id='{other}',access_enabled=true where character_id='eblis';
              insert into antaroth_private.observatory_operator (user_id) values ('{alice}');
              insert into antaroth_private.sheet_read_grants (reader_id,character_id) values ('{alice}','zayn');
            """)
            data = json.loads(check_output(['node', '--input-type=module', '-e',
                "import { newZayn } from './js/zayn-rules.js'; "
                "import { archetypes } from './js/zayn-catalog.js'; "
                "console.log(JSON.stringify({sheet:newZayn(),ids:archetypes.map(card=>card.id)}));"], cwd=ROOT))
            doc = data["sheet"]
            # Usa o limite de transporte de cada imagem sem depender de decodificação gráfica no banco.
            image = "data:image/jpeg;base64," + b64encode(b"\xff\xd8\xff" + b"x" * 6139 + b"\xff\xd9").decode()
            doc["cardArt"] = dict.fromkeys(data["ids"], image)
            big_art = "data:image/jpeg;base64," + b64encode(b"\xff\xd8\xff" + b"x" * 24571 + b"\xff\xd9").decode()
            webp_bytes = b"RIFF" + (12000 - 8).to_bytes(4, "little") + b"WEBP" + b"x" * (12000 - 12)
            webp_art = "data:image/webp;base64," + b64encode(webp_bytes).decode()
            doc["cardArt"]["garca"] = {"mode": "full", "url": big_art}
            doc["cardArt"]["raposa"] = {"mode": "illustration", "url": webp_art}

            doc["cardArt"]["arquetipo-de-teste"] = doc["cardArt"].pop("raposa")
            doc["cartomante"]["active"] = ["arquetipo-de-teste"]
            doc["cartomante"]["uses"] = {"arquetipo-de-teste": 2}
            doc["cartomante"]["resourceFromFuture"] = {"remaining": 17}

            status, payload = db.api(WRITE, "POST", write_payload("zayn", doc), token)
            self.assertEqual(status, 200, payload)
            self.assertEqual(payload["revision"], 1)
            self.assertEqual(db.api(SHEETS + "?character_id=eq.zayn", token=token)[1][0]["document"], doc)
            self.assertEqual(db.api(SHEETS + "?character_id=eq.zayn", token=outsider)[1], [])
            self.assertNotEqual(db.api(WRITE, "POST", (write_payload("zayn", doc) | {"p_expected_revision": 1}), observer)[0], 200)
            status, rows = db.api("/rest/v1/rpc/antaroth_observe_sheets", "POST",
                {"p_character_ids": ["zayn"], "p_known_revisions": {}}, observer)
            self.assertEqual(status, 200, rows)
            self.assertEqual(rows[0]["document"]["cardArt"], doc["cardArt"])
            bad = deepcopy(doc)
            bad["cardArt"]["coelho"] = "https://example.invalid/art.jpg"
            self.assertNotEqual(db.api(WRITE, "POST", (write_payload("zayn", bad) | {"p_expected_revision": 1}), token)[0], 200)
            over_budget = deepcopy(doc)
            over_budget["cardArt"]["gato"] = {"mode": "full", "url": big_art}
            self.assertNotEqual(db.api(WRITE, "POST", write_payload("zayn", over_budget) |
                                       {"p_expected_revision": 1}, token)[0], 200)
            changed = deepcopy(doc)
            del changed["cardArt"]["coelho"]
            self.assertEqual(db.api(WRITE, "POST", (write_payload("zayn", changed) | {"p_expected_revision": 1}), token)[0], 200)
            history = db.api("/rest/v1/antaroth_sheet_versions?character_id=eq.zayn&order=revision.asc", token=token)[1]
            self.assertEqual(history[0]["document"]["cardArt"]["coelho"], image)
            status, sent = rpc(db, "send", message("individual", "Carta de teste", "zayn"), observer)
            self.assertEqual(status, 200, sent)
            status, inbox = rpc(db, "inbox_page", {"p_character_id": "zayn", "p_page": 1, "p_known": None}, token)
            self.assertEqual(status, 200, inbox)
            self.assertEqual(inbox["messages"][0]["body"], "Carta de teste")
            self.assertNotEqual(rpc(db, "inbox_page", {"p_character_id": "zayn", "p_page": 1, "p_known": None}, outsider)[0], 200)
