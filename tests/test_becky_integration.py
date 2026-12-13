"""Ativação, migração incremental e sincronização da Becky em serviços descartáveis."""
from contextlib import ExitStack
from copy import deepcopy
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from uuid import UUID

from playwright.sync_api import expect, sync_playwright
from site_publico import ROOT, prepare_release
from test_eblis_sync_browser import QuietHandler
from test_luccis_integration import luccis
from test_observatorio_api import HISTORY, OBSERVE, OBSERVER_IDENTIFIER, SHEETS, WRITE, observe, synthetic_sheets, write_payload
from test_supabase_pilot import Fixture


ACTIVATION = ROOT / "docs/ativacao-becky"
MIGRATION = ROOT / "supabase/migrations/20261213153248_antaroth_becky_schema.sql"
PREDECESSOR = "20261212120000"
INBOX = "/rest/v1/rpc/antaroth_comms_inbox"


def new_becky():
    return {
        "beckyVersion": 1, "resources": dict(level=2, life=None, corruption=None),
        "attributes": dict.fromkeys(("FOR", "AGI", "VIG", "INT", "SEN", "CAR")),
        "overrides": dict.fromkeys(("lifeMax", "corruptionMax", "defense", "dodge", "block", "bp", "speed", "inventory")),
        "skills": {}, "entries": [], "conditions": "", "notes": "",
        "command": dict(balance=None, maximum=None), "vigorByLevel": {}, "dodgeMode": "class",
    }


class BeckyIntegrationTest(unittest.TestCase):
    def test_activation_preserves_existing_sheets_and_connects_becky(self):
        with ExitStack() as stack:
            fixture = stack.enter_context(Fixture(through=PREDECESSOR))
            alice_id, alice_password = fixture.create_confirmed_user(OBSERVER_IDENTIFIER)
            fixture.sql(f"insert into antaroth_private.observatory_operator (user_id) values ('{UUID(alice_id)}');")
            sessions = {}
            previous_documents = {**synthetic_sheets(), "luccis": {**luccis(), "notes": "Anterior à migração"}}
            for character, document in previous_documents.items():
                email = f"{character}@antaroth.invalid"
                owner, password = fixture.create_confirmed_user(email)
                fixture.link(character, owner)
                sessions[character] = fixture.login(email, password)[1]["access_token"]
                status, saved = fixture.api(WRITE, "POST", write_payload(character, document), sessions[character])
                self.assertEqual((status, saved.get("revision")), (200, 1), saved)
                fixture.sql(f"insert into antaroth_private.sheet_read_grants (reader_id, character_id) "
                            f"values ('{UUID(alice_id)}', '{character}');")

            def verify():
                return fixture.sql("", "-f", ACTIVATION / "verificar.sql").splitlines()

            before = verify()
            self.assertEqual(before[-1], "t|f|f")
            fixture.apply_migration(MIGRATION)
            # Atualiza o cache de assinaturas do PostgREST após a migração incremental.
            fixture.sql("notify pgrst, 'reload schema';")
            after = verify()
            self.assertEqual(after[-1], "t|f|f")
            unchanged = lambda rows: sorted(row for row in rows if row.split("|", 1)[0] in previous_documents)
            self.assertEqual(len(unchanged(before)), 4)
            self.assertEqual(unchanged(before), unchanged(after))

            email = "becky@antaroth.invalid"
            _, password = fixture.create_confirmed_user(email)
            fixture.sql("", "-f", ACTIVATION / "vincular.sql")
            linked = verify()
            self.assertEqual(linked[-1], "t|t|t")
            self.assertEqual(unchanged(before), unchanged(linked))
            self.assertEqual(fixture.sql("select count(*) from pg_auth_members "
                                         "where roleid = 'antaroth_sync_admin'::regrole "
                                         "and member = 'postgres'::regrole"), "0")
            alice = fixture.login(OBSERVER_IDENTIFIER, alice_password)[1]["access_token"]
            owner = fixture.login(email, password)[1]["access_token"]
            player = sessions["nyara"]

            legacy_status, legacy_rows = observe(fixture, alice)
            self.assertEqual(legacy_status, 200)
            self.assertEqual({row["character_id"] for row in legacy_rows}, previous_documents.keys())
            expanded = {"p_include_becky": True}
            response, rows = fixture.api(OBSERVE, "POST", expanded, alice)
            self.assertEqual(response, 200, rows)
            self.assertEqual({row["character_id"] for row in rows}, {*previous_documents, "becky"})
            self.assertEqual(fixture.api(OBSERVE, "POST", expanded, player)[0], 403)
            self.assertIn(fixture.api(OBSERVE, "POST", expanded)[0], (401, 403))

            data = new_becky()
            status, result = fixture.api(WRITE, "POST", write_payload("becky", data), owner)
            self.assertEqual((status, result["message"]), (400, "EMPTY_SHEET_DOCUMENT"))
            valid = deepcopy(data)
            valid["command"].update(balance=4, log=dict(entities={"Argos": "active"}, focus={}, favorite=None,
                                                         evasive=False, blessing=False, opportunity=False, sacrifice=0))
            invalid_documents = [
                {**valid, "luccisVersion": 1},
                {**valid, "command": {**valid["command"], "balance": -1}},
                {**valid, "command": {**valid["command"], "log": {"entities": []}}},
                {**valid, "command": {**valid["command"], "log": {**valid["command"]["log"], "life": {"Argos": 1.5}}}},
                {**valid, "vigorByLevel": {"16": 1}},
            ]
            for invalid in invalid_documents:
                status, result = fixture.api(WRITE, "POST", write_payload("becky", invalid), owner)
                self.assertEqual((status, result["message"]), (400, "INVALID_SHEET_DOCUMENT"))
            for other in (alice, player):
                self.assertEqual(fixture.api(SHEETS + "?character_id=eq.becky", token=other), (200, []))
                self.assertEqual(fixture.api(HISTORY + "?character_id=eq.becky", token=other), (200, []))
                self.assertEqual(fixture.api(WRITE, "POST", write_payload("becky", valid), other)[0], 403)
            self.assertEqual(fixture.api(SHEETS + "?character_id=eq.nyara", token=owner), (200, []))
            self.assertEqual(fixture.api(WRITE, "POST", write_payload("nyara", previous_documents["nyara"]), owner)[0], 403)
            # Backups anteriores podem trazer o diário sem a tabela de PV.
            self.assertEqual(fixture.api(WRITE, "POST", write_payload("becky", valid), owner)[1].get("revision"), 1)

            folder = Path(stack.enter_context(TemporaryDirectory(prefix="becky-ativacao-")))
            root = os.environ.get("ANTAROTH_TEST_SITE_AT_ROOT", "1") == "1"
            site = folder / ("site" if root else "antaroth")
            prepare_release(site, "comunicacoes")
            # Configura uma única origem Supabase descartável para todas as fichas e o Observatório.
            config = json.dumps({"url": fixture.url, "publishableKey": fixture.anon})
            (site / "js/eblis-cloud-config.js").write_text(
                f"export const eblisOfficialConfig = {config};\n"
                "export const eblisCloudConfig = { ...eblisOfficialConfig, communications: true };\n")
            server = stack.enter_context(ThreadingHTTPServer(
                ("127.0.0.1", 0), partial(QuietHandler, directory=site if root else folder)))
            Thread(target=server.serve_forever, daemon=True).start()
            stack.callback(server.shutdown)
            hub = f"http://127.0.0.1:{server.server_port}/" + ("" if root else "antaroth/")
            pw = stack.enter_context(sync_playwright())
            engine = os.environ.get("ANTAROTH_TEST_BROWSER", "chromium")
            executable = os.environ.get("ANTAROTH_WEBKIT_EXECUTABLE") if engine == "webkit" else None
            browser = stack.enter_context(getattr(pw, engine).launch(executable_path=executable))
            device = pw.devices["iPhone 13" if engine == "webkit" else "Pixel 7"].copy()
            device.pop("default_browser_type")
            desktop = stack.enter_context(browser.new_context(viewport={"width": 1440, "height": 950}))
            mobile = stack.enter_context(browser.new_context(**device))
            observer = stack.enter_context(browser.new_context(reduced_motion="reduce"))
            for context in (desktop, mobile, observer):
                context.route("**/*", lambda route: route.continue_()
                              if route.request.url.startswith((hub, fixture.url + "/")) else route.abort())

            first = desktop.new_page()
            first.goto(hub)
            first.get_by_role("radio", name="Becky", exact=True).click()
            first.get_by_role("button", name="Abrir ficha de Becky", exact=True).click()
            second = mobile.new_page()
            second.goto(hub + "fichas/becky.html")
            for page in (first, second):
                page.locator("#sync-password").fill(password)
                page.locator("#sync-login").click()
                expect(page.locator("#command-balance")).to_have_value("4")
                expect(page.locator("#life")).to_have_value("")
                expect(page.locator("#command-status")).to_contain_text("Argos · Invocada")
                if page is second:
                    page.locator('#mobile-nav a[href="#arquivo"]').tap()
                page.locator("#anotacoes summary").click()

            first.locator("#notes").fill("Revisão fictícia da Becky")
            first.locator("#save-now").click()
            expect(first.locator("#save-status")).to_contain_text("Salvo na nuvem", timeout=20000)
            expect(second.locator("#notes")).to_have_value("Revisão fictícia da Becky", timeout=20000)
            first.locator("#becky-sync > summary").click()
            first.locator("#sync-history-panel > summary").click()
            first.locator("#sync-history").select_option("1")
            first.once("dialog", lambda prompt: prompt.accept())
            first.locator("#sync-history-restore").click()
            expect(first.locator("#notes")).to_have_value("")
            expect(second.locator("#notes")).to_have_value("", timeout=20000)
            self.assertEqual(fixture.sql("select reason from public.antaroth_sheet_versions "
                                         "where character_id = 'becky' order by revision"), "save\nsave\nrestore")
            for token in (alice, player):
                self.assertEqual(fixture.api(HISTORY + "?character_id=eq.becky", token=token), (200, []))

            watch = observer.new_page()
            watch.goto(hub + "observatorio/?motion=still")
            watch.locator("#watch-password").fill(alice_password)
            watch.locator("#watch-enter").click()
            watch.locator('[data-observe="becky"]').click()
            watch.locator("[data-open-sheet]").click()
            projection = watch.get_by_role("dialog", name="Consulta somente leitura")
            expect(projection).to_contain_text("Comandante · Nível 2")
            expect(projection).to_contain_text("Argos")
            expect(projection).to_contain_text("Invocada")
            self.assertEqual(projection.locator("input, textarea, select").count(), 0)
            projection.get_by_role("button", name="Fechar ficha").click()
            watch.locator("#watch-comms-open").click()
            watch.locator("#watch-comms-to").select_option("becky")
            watch.locator("#watch-comms-text").fill("Mensagem fictícia para Becky")
            watch.locator("#watch-comms-send").click()
            expect(watch.locator("#watch-comms-list")).to_contain_text("Mensagem fictícia para Becky")
            self.assertEqual(fixture.api(INBOX, "POST", {"p_character_id": "becky"}, player)[0], 403)
            first.get_by_role("button", name="Mensagens").click()
            first.locator(".inbox-summary").click()
            expect(first.locator(".inbox-body")).to_have_text("Mensagem fictícia para Becky")
            first.get_by_role("button", name="Confirmar leitura").click()
            expect(first.locator(".inbox-read")).to_have_text("Leitura confirmada")
            self.assertEqual(unchanged(before), unchanged(verify()))


if __name__ == "__main__":
    unittest.main()
