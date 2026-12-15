"""Rascunhos fictícios sob falha de IndexedDB na ficha local e na vinculada."""
from contextlib import ExitStack
from functools import partial
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

from playwright.sync_api import expect, sync_playwright

from offline_manifest import stamp_offline_worker
from site_publico import PUBLIC_FILES, ROOT, prepare_local_preview
from test_eblis_sync_browser import QuietHandler
from test_supabase_pilot import Fixture


class DraftProtectionTest(unittest.TestCase):
    def start_site(self, stack, fixture=None):
        site = Path(stack.enter_context(TemporaryDirectory(prefix="antaroth-rascunho-"))) / "site"
        prepare_local_preview(site)
        if fixture:
            config = {"url": fixture.url, "publishableKey": fixture.anon}
            (site / "js/nyara-cloud-config.js").write_text(
                f"export const nyaraCloudConfig = {json.dumps(config)};\n", encoding="utf-8")
            stamp_offline_worker(site, ROOT / "eblis-offline-worker.js", PUBLIC_FILES)
        server = stack.enter_context(ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=site)))
        Thread(target=server.serve_forever, daemon=True).start()
        stack.callback(server.shutdown)
        browser = stack.enter_context(stack.enter_context(sync_playwright()).chromium.launch())
        return browser, f"http://127.0.0.1:{server.server_port}/"

    def open_sheet(self, browser, base, character, fixture=None):
        context = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, accept_downloads=True)
        allowed = (base, fixture.url + "/") if fixture else (base,)
        context.route("**/*", lambda route: route.continue_()
                      if route.request.url.startswith(allowed) else route.abort())
        context.add_init_script("""(() => {
            const put = IDBObjectStore.prototype.put;
            IDBObjectStore.prototype.put = function(...args) {
                if (window.failedStore === this.name) throw new DOMException('Quota de teste.', 'QuotaExceededError');
                return put.apply(this, args);
            };
        })()""")
        page = context.new_page()
        page.goto(base + f"fichas/{character}.html")
        return context, page

    def pane(self, page, name):
        page.locator("#mobile-nav").get_by_role("link", name=name).tap()

    def change_life(self, page, value):
        page.locator("#life").fill(str(value))
        page.locator("#life").blur()

    def export(self, page):
        page.locator("#export-json").tap()
        with page.expect_download() as event:
            page.get_by_role("link", name="Baixar JSON", exact=True).tap()
        return json.loads(event.value.path().read_bytes())["data"]

    def check_exit_guard(self, page):
        self.assertTrue(page.evaluate("""() => {
            const event = new Event('beforeunload', {cancelable: true});
            dispatchEvent(event);
            return event.defaultPrevented;
        }"""))

    def test_mobile_feedback_keeps_draft_visible_and_retries_local_write(self):
        with ExitStack() as stack:
            browser, base = self.start_site(stack)
            for character in ("eblis", "nyara", "lexoh", "luccis", "becky"):
                with self.subTest(character=character), ExitStack() as visit:
                    context, page = self.open_sheet(browser, base, character)
                    visit.enter_context(context)
                    indicator = page.locator("#mobile-save-indicator")
                    expect(indicator).to_be_in_viewport()
                    page.evaluate("window.failedStore = 'sheetDocuments'")
                    self.change_life(page, 12)
                    expect(indicator).to_have_text("Falha ao salvar")
                    expect(indicator).to_be_in_viewport()
                    self.check_exit_guard(page)
                    self.pane(page, "Arquivo")
                    expect(page.locator("#save-status")).to_contain_text("exporte o rascunho")
                    self.assertEqual(self.export(page)["resources"]["life"], 12)
                    page.evaluate("window.failedStore = null")
                    page.locator("#save-now").tap()
                    expect(indicator).to_have_text("Salvo")
                    page.reload()
                    expect(page.locator("#life")).to_have_value("12")

    def test_failed_linked_write_blocks_sign_out_until_the_draft_is_safe(self):
        with ExitStack() as stack:
            fixture = stack.enter_context(Fixture())
            owner, password = fixture.create_confirmed_user("nyara@antaroth.invalid")
            self.assertEqual(fixture.link("nyara", owner), "nyara")
            browser, base = self.start_site(stack, fixture)
            context, page = self.open_sheet(browser, base, "nyara", fixture)
            stack.enter_context(context)
            page.locator("#sync-password").fill(password)
            page.locator("#sync-login").click()
            expect(page.locator("#nyara-access")).to_be_hidden()
            page.evaluate("window.failedStore = 'syncWorkspaces'")
            self.change_life(page, 19)
            expect(page.locator("#mobile-save-indicator")).to_have_text("Falha ao salvar")
            self.pane(page, "Arquivo")
            page.locator("#nyara-sync > summary").click()
            page.locator("#sync-logout").click()
            expect(page.locator("#sync-feedback")).to_contain_text("rascunho continua nesta aba")
            expect(page.locator("#nyara-access")).to_be_hidden()
            self.assertEqual(self.export(page)["resources"]["life"], 19)
            self.check_exit_guard(page)
            page.evaluate("window.failedStore = null")
            page.locator("#save-now").tap()
            expect(page.locator("#save-status")).to_contain_text("Salvo na nuvem", timeout=15000)
            page.locator("#sync-logout").click()
            expect(page.locator("#nyara-access")).to_be_visible()
            self.assertEqual(fixture.sql("select document #>> '{resources,life}' "
                                         "from public.antaroth_sheets where character_id='nyara'"), "19")


if __name__ == "__main__":
    unittest.main()
