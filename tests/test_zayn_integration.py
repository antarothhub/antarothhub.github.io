"""Candidata v18 com sete fichas e sincronização das imagens em ambiente descartável."""
from contextlib import ExitStack
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

from playwright.sync_api import expect, sync_playwright

from offline_manifest import stamp_offline_worker
from site_publico import PUBLIC_FILES, prepare_release
from test_sheet_storage import QuietHandler
from test_supabase_pilot import Fixture, ROOT
from test_zayn_activation import ACTIVATION, PREDECESSOR, VERSION, setup_v17


class ZaynIntegrationTest(unittest.TestCase):
    def test_link_art_restore_and_read_only_integrations(self):
        with ExitStack() as stack:
            db = stack.enter_context(Fixture(through=PREDECESSOR))
            observer_password, _, documents = setup_v17(db)
            db.apply_migration(next((ROOT / "supabase/migrations").glob(VERSION + "*")))
            _, password = db.create_confirmed_user("zayn@antaroth.invalid")
            db.sql("", "-f", ACTIVATION / "vincular.sql")

            folder = Path(stack.enter_context(TemporaryDirectory(prefix="antaroth-zayn-integrado-")))
            site = folder / "site"
            prepare_release(site, "comunicacoes")
            connection = json.dumps({"url": db.url, "publishableKey": db.anon})
            (site / "js/eblis-cloud-config.js").write_text(
                f"export const eblisOfficialConfig = {connection};\n"
                "export const eblisCloudConfig = { ...eblisOfficialConfig, communications: true };\n")
            stamp_offline_worker(site, ROOT / "eblis-offline-worker.js", PUBLIC_FILES)
            server = stack.enter_context(ThreadingHTTPServer(
                ("127.0.0.1", 0), partial(QuietHandler, directory=site)))
            Thread(target=server.serve_forever, daemon=True).start()
            stack.callback(server.shutdown)
            hub = f"http://127.0.0.1:{server.server_port}/"

            playwright = stack.enter_context(sync_playwright())
            engine = os.getenv("ANTAROTH_TEST_BROWSER", "chromium")
            browser = stack.enter_context(getattr(playwright, engine).launch())
            desktop = stack.enter_context(browser.new_context(accept_downloads=True))
            mobile = stack.enter_context(browser.new_context(viewport={"width": 390, "height": 844},
                                                               has_touch=True, is_mobile=True))
            observer_options = {"viewport": {"width": 390, "height": 844}, "has_touch": True, "is_mobile": True} if engine == "webkit" else {}
            observer = stack.enter_context(browser.new_context(**observer_options))
            blocked = []
            for context in (desktop, mobile, observer):
                def route_request(route):
                    if route.request.url.startswith((hub, db.url + "/")):
                        route.continue_()
                    else:
                        blocked.append(route.request.url)
                        route.abort()
                context.route("**/*", route_request)

            def login(page):
                page.locator("#sync-password").fill(password)
                page.locator("#sync-login").click()
                expect(page.locator("#zayn-access")).to_be_hidden(timeout=20000)

            page = desktop.new_page()
            page.goto(hub)
            expect(page.get_by_role("radio")).to_have_count(7)
            page.get_by_role("radio", name="Zayn Ankhari").click()
            page.get_by_role("button", name="Abrir ficha de Zayn Ankhari").click()
            login(page)
            page.get_by_label("Nível", exact=True).fill("2")
            page.get_by_label("Sentidos (SEN)").fill("1")
            page.locator(".tarot").first.click()
            page.get_by_role("button", name="Ativar carta").click()
            sample = page.evaluate("""async () => {
              const canvas = document.createElement('canvas');
              canvas.width = 360; canvas.height = 480;
              const c = canvas.getContext('2d');
              c.fillStyle = '#512179'; c.fillRect(0,0,360,480);
              c.strokeStyle = '#e4bc72'; c.lineWidth = 8; c.strokeRect(16,16,328,448);
              c.fillStyle = '#ecd8ac'; c.fillRect(112,118,136,246);
              return Array.from(new Uint8Array(await (await new Promise(resolve => canvas.toBlob(resolve))).arrayBuffer()));
            }""")
            page.get_by_label("Imagem personalizada").set_input_files(
                {"name": "ficticia.png", "mimeType": "image/png", "buffer": bytes(sample)})
            page.locator("#card-crop-mode").select_option("full")
            page.get_by_role("button", name="Aplicar imagem").click()
            page.get_by_role("button", name="Fechar carta").click()
            page.locator("#save-now").click()
            expect(page.locator("#save-status")).to_contain_text("Salvo na nuvem", timeout=20000)
            original = page.locator(".tarot img:visible").get_attribute("src")
            self.assertTrue(original.startswith("data:image/"))
            revision = db.sql("select revision from public.antaroth_sheets where character_id='zayn';")

            copy = mobile.new_page()
            copy.goto(page.url)
            login(copy)
            expect(copy.locator(".tarot [data-art-mode=full] img:visible")).to_have_attribute("src", original)
            page.locator(".tarot").first.click()
            page.get_by_role("button", name="Restaurar arte padrão").click()
            page.get_by_role("button", name="Fechar carta").click()
            page.locator("#save-now").click()
            expect(page.locator("#save-status")).to_contain_text("Salvo na nuvem", timeout=20000)
            expect(page.locator(".tarot img:visible")).to_have_count(0)
            if page.locator("#zayn-sync").get_attribute("open") is None:
                page.locator("#zayn-sync > summary").click()
            page.locator("#sync-history-panel > summary").click()
            page.locator("#sync-history").select_option(revision)
            page.once("dialog", lambda prompt: prompt.accept())
            page.locator("#sync-history-restore").click()
            expect(page.locator(".tarot img:visible")).to_have_attribute("src", original, timeout=20000)

            watch = observer.new_page()
            watch.goto(hub + "observatorio/?motion=still")
            watch.locator("#watch-password").fill(observer_password)
            watch.locator("#watch-enter").click()
            expect(watch.locator("[data-observe]")).to_have_count(7)
            readonly = watch.get_by_role("dialog", name="Consulta somente leitura")
            for id, document in documents.items():
                watch.locator(f'[data-observe="{id}"]').click()
                watch.locator("[data-open-sheet]").click()
                expect(readonly).to_contain_text(document["notes"])
                readonly.get_by_role("button", name="Fechar ficha").click()
            watch.locator('[data-observe="zayn"]').click()
            watch.locator("[data-open-sheet]").click()
            expect(readonly).to_contain_text("Cartomante · Nível 2")
            expect(readonly.locator("input,select,textarea")).to_have_count(0)
            readonly.get_by_role("button", name="Fechar ficha").click()
            watch.locator("#watch-comms-open").click()
            watch.locator("#watch-comms-to").select_option("zayn")
            watch.locator("#watch-comms-text").fill("Recado fictício para Zayn")
            watch.locator("#watch-comms-send").click()
            expect(watch.locator("#watch-comms-list")).to_contain_text("Recado fictício para Zayn")
            copy.get_by_role("button", name="Mensagens").tap()
            copy.locator(".inbox-summary").tap()
            expect(copy.locator(".inbox-body")).to_have_text("Recado fictício para Zayn")
            copy.get_by_role("button", name="Confirmar leitura").tap()
            expect(copy.locator(".inbox-read")).to_have_text("Leitura confirmada")
            if engine == "chromium":
                expect(page.locator("#offline-cache-status")).to_have_attribute("data-state", "ready")
                self.assertTrue(any(key.endswith(":18") for key in page.evaluate("caches.keys()")))
                desktop.set_offline(True)
                page.reload()
                expect(page.locator(".tarot img:visible")).to_have_attribute("src", original)
            self.assertEqual(blocked, [])
