"""Ativação pelo Hub em Auth, PostgREST e PostgreSQL descartáveis."""
from contextlib import ExitStack
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from uuid import UUID

from playwright.sync_api import expect, sync_playwright
from offline_manifest import stamp_offline_worker
from site_publico import PUBLIC_FILES, ROOT, prepare_release
from test_becky_integration import new_becky
from test_eblis_sync_browser import QuietHandler
from test_luccis_integration import luccis
from test_observatorio_api import OBSERVER_IDENTIFIER, WRITE, synthetic_sheets, write_payload
from test_supabase_pilot import Fixture


MIGRATION = ROOT / "supabase/migrations/20261217190000_antaroth_nacht_schema.sql"
ACTIVATION = ROOT / "docs/ativacao-nacht"
PREDECESSOR = "20261214122000"


def setup_six_sheets(db):
    documents = {**synthetic_sheets(), "luccis": luccis(), "becky": new_becky()}
    observer_id, observer_password = db.create_confirmed_user(OBSERVER_IDENTIFIER)
    observer_id = UUID(observer_id)
    db.sql(f"insert into antaroth_private.observatory_operator(user_id) values ('{observer_id}');")
    for character, document in documents.items():
        document["notes"] = "Registro v16 · " + character
        email = character + "@antaroth.invalid"
        owner, password = db.create_confirmed_user(email)
        db.sql(f"""
            update public.antaroth_sheets set owner_id = '{UUID(owner)}', access_enabled = true
            where character_id = '{character}';
            insert into antaroth_private.sheet_read_grants (reader_id, character_id)
            values ('{observer_id}', '{character}');
        """)
        token = db.login(email, password)[1]["access_token"]
        status, saved = db.api(WRITE, "POST", write_payload(character, document), token)
        if status != 200 or saved.get("revision") != 1:
            raise AssertionError("Não foi possível preparar " + character)
    db.apply_migration(MIGRATION)
    email = "nacht@antaroth.invalid"
    _, password = db.create_confirmed_user(email)
    db.sql("", "-f", ACTIVATION / "vincular.sql")
    return observer_password, password, documents


class NachtActivationBrowserTest(unittest.TestCase):
    def test_first_link_across_devices_observer_and_comms(self):
        with ExitStack() as stack:
            db = stack.enter_context(Fixture(through=PREDECESSOR))
            observer_password, password, previous_documents = setup_six_sheets(db)
            self.assertEqual(db.sql("select revision from public.antaroth_sheets where character_id = 'nacht'"), "0")

            folder = Path(stack.enter_context(TemporaryDirectory(prefix="nacht-ativacao-")))
            prefix = "/antaroth/" if os.environ.get("ANTAROTH_TEST_SITE_AT_ROOT") == "0" else "/"
            site = folder / "antaroth"
            prepare_release(site, "comunicacoes")
            connection = json.dumps({"url": db.url, "publishableKey": db.anon})
            (site / "js/eblis-cloud-config.js").write_text(
                f"export const eblisOfficialConfig = {connection};\n"
                "export const eblisCloudConfig = { ...eblisOfficialConfig, communications: true };\n", encoding="utf-8")
            stamp_offline_worker(site, ROOT / "eblis-offline-worker.js", PUBLIC_FILES)
            server = stack.enter_context(ThreadingHTTPServer(
                ("127.0.0.1", 0), partial(QuietHandler, directory=site if prefix == "/" else folder)))
            Thread(target=server.serve_forever, daemon=True).start()
            stack.callback(server.shutdown)
            hub = f"http://127.0.0.1:{server.server_port}" + prefix

            pw = stack.enter_context(sync_playwright())
            engine = os.environ.get("ANTAROTH_TEST_BROWSER", "chromium")
            browser = stack.enter_context(getattr(pw, engine).launch())
            device = pw.devices["iPhone 13" if engine == "webkit" else "Pixel 7"].copy()
            device.pop("default_browser_type")
            device.update(viewport={"width": 390, "height": 844}, screen={"width": 390, "height": 844})
            desktop = stack.enter_context(browser.new_context(viewport={"width": 1440, "height": 950}))
            mobile = stack.enter_context(browser.new_context(**device))
            observer = stack.enter_context(browser.new_context(**device, reduced_motion="reduce"))
            failures = []
            for context in (desktop, mobile, observer):
                def restrict(route):
                    target = route.request.url
                    if target.startswith((hub, db.url + "/")):
                        route.continue_()
                    else:
                        failures.append(target)
                        route.abort()
                context.route("**/*", restrict)

            def open_notes(page):
                panel = page.get_by_text("Condições e anotações", exact=True)
                if panel.locator("..").get_attribute("open") is None:
                    panel.click()
                return page.locator('[data-field="notes"]')

            def set_number(page, label, value):
                field = page.get_by_label(label, exact=True)
                field.fill(str(value))
                field.blur()

            def login(page):
                page.locator("#sync-password").fill(password)
                page.locator("#sync-login").click()

            first = desktop.new_page()
            first.goto(hub)
            first.get_by_role("radio", name="Nacht", exact=True).click()
            first.get_by_role("button", name="Abrir ficha de Nacht", exact=True).click()
            first.wait_for_url(hub + "fichas/nacht.html")
            first.locator("#sync-local-mode").click()
            expect(first.locator("#hunger")).to_have_value("")
            open_notes(first).fill("Rascunho local de teste")
            first.locator("#save-now").click()
            expect(first.locator("#save-status")).to_contain_text("Ficha salva neste navegador")
            first.locator("#nacht-sync summary").first.click()
            first.locator("#sync-open-login").click()
            login(first)
            expect(first.locator("#sync-local")).to_have_value(
                re.compile("Rascunho local de teste"))
            expect(first.locator("#sync-remote")).to_have_value("Ficha vazia.")
            first.locator("#sync-keep-local").click()
            expect(first.locator("#save-status")).to_contain_text("Salvo na nuvem", timeout=20000)
            self.assertEqual(first.evaluate("""async () => {
                const { loadSheet } = await import('../js/sheets.js');
                return (await loadSheet('nacht')).data.notes;
            }"""), "Rascunho local de teste")

            second = mobile.new_page()
            second.goto(hub + "fichas/nacht.html")
            login(second)
            expect(open_notes(second)).to_have_value("Rascunho local de teste")
            for label, value in [("Nível", 3), ("Sentidos (SEN)", 1), ("Carisma (CAR)", 2), ("Pontos de Fome", 2)]:
                set_number(first, label, value)
            first.locator("#power-catalog-panel > summary").click()
            first.locator("#power-picker").select_option("sede")
            first.get_by_role("button", name="Selecionar poder").click()
            open_notes(first).fill("Revisão sincronizada")
            first.locator("#save-now").click()
            expect(first.locator("#save-status")).to_contain_text("Salvo na nuvem", timeout=20000)
            expect(second.locator("#hunger")).to_have_value("2", timeout=22000)
            expect(second.locator('[data-field="notes"]')).to_have_value("Revisão sincronizada", timeout=22000)

            watch = observer.new_page()
            watch.goto(hub + "observatorio/?motion=still")
            watch.locator("#watch-password").fill(observer_password)
            watch.locator("#watch-enter").click()
            expect(watch.locator("[data-observe]")).to_have_count(6)
            readonly = watch.get_by_role("dialog", name="Consulta somente leitura")
            for character, document in previous_documents.items():
                watch.locator(f'[data-observe="{character}"]').tap()
                watch.locator("[data-open-sheet]").tap()
                expect(readonly).to_contain_text(document["notes"])
                expect(readonly.locator("input, select, textarea")).to_have_count(0)
                readonly.get_by_role("button", name="Fechar ficha").tap()
            watch.locator('[data-observe="nacht"]').tap()
            watch.locator("[data-open-sheet]").tap()
            expect(readonly).to_contain_text("Marcada · Nível 3")
            expect(readonly).to_contain_text("2 / 5")
            expect(readonly).to_contain_text("Sede vampírica")
            expect(readonly).to_contain_text("Infortúnios do Profano")
            expect(readonly.locator("input, select, textarea")).to_have_count(0)
            readonly.get_by_role("button", name="Fechar ficha").tap()
            watch.locator("#watch-comms-open").tap()
            watch.locator("#watch-comms-to").select_option("nacht")
            watch.locator("#watch-comms-text").fill("Recado fictício reservado a Nacht")
            watch.locator("#watch-comms-send").tap()
            expect(watch.locator("#watch-comms-list")).to_contain_text("Recado fictício reservado a Nacht")

            second.get_by_role("button", name="Mensagens").tap()
            second.locator(".inbox-summary").tap()
            expect(second.locator(".inbox-body")).to_have_text("Recado fictício reservado a Nacht")
            second.get_by_role("button", name="Confirmar leitura").tap()
            expect(second.locator(".inbox-read")).to_have_text("Leitura confirmada")
            second.get_by_role("button", name="Fechar", exact=True).tap()
            first.locator("#sync-history-panel > summary").click()
            first.locator("#sync-history").select_option("1")
            first.once("dialog", lambda prompt: prompt.accept())
            first.locator("#sync-history-restore").click()
            expect(first.locator('[data-field="notes"]')).to_have_value("Rascunho local de teste", timeout=20000)
            expect(second.locator('[data-field="notes"]')).to_have_value("Rascunho local de teste", timeout=22000)
            self.assertEqual(db.sql("select reason from public.antaroth_sheet_versions where character_id = 'nacht' "
                                    "order by revision desc limit 1"), "restore")
            self.assertEqual(failures, [])


if __name__ == "__main__":
    unittest.main()
