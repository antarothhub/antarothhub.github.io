"""Becky em pacote local, com origens e dados descartáveis."""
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
from servir_becky import prepare_becky_preview
from site_publico import prepare_release
from test_eblis import QuietHandler


class BeckySheetTest(unittest.TestCase):
    def test_local_package_restore_exports_and_mobile(self):
        with ExitStack() as stack:
            folder = Path(stack.enter_context(TemporaryDirectory()))
            prepare_release(folder / "public", "comunicacoes")
            self.assertTrue((folder / "public/fichas/becky.html").exists())
            site = folder / "local"
            prepare_becky_preview(site)
            server = stack.enter_context(ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=site)))
            Thread(target=server.serve_forever, daemon=True).start()
            stack.callback(server.shutdown)
            hub = f"http://127.0.0.1:{server.server_port}/"
            pw = stack.enter_context(sync_playwright())
            engine = os.environ.get("ANTAROTH_TEST_BROWSER", "chromium")
            executable = os.environ.get("ANTAROTH_WEBKIT_EXECUTABLE") if engine == "webkit" else None
            browser = stack.enter_context(getattr(pw, engine).launch(executable_path=executable))
            with browser.new_context(accept_downloads=True, viewport={"width": 1440, "height": 950}) as desktop:
                page = desktop.new_page()
                errors, external = [], []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("request", lambda request: None if request.url.startswith(hub) else external.append(request.url))
                page.goto(hub)
                page.get_by_role("radio", name="Becky", exact=True).click()
                page.get_by_role("button", name="Abrir ficha de Becky", exact=True).click()
                expect(page.get_by_label("Nível", exact=True)).to_have_value("2")
                expect(page.locator("#command-balance")).to_have_value("")
                expect(page.locator("#class-abilities")).to_contain_text("Benção do mar")
                expect(page.locator("#class-abilities")).not_to_contain_text("Imperatriz")
                page.get_by_label("CAR", exact=True).fill("2")
                expect(page.locator("#command-maximum")).to_have_text("/ 10")
                page.locator("#command-balance").fill("7")
                page.locator("#command-balance").blur()
                page.locator("#save-now").click()
                expect(page.locator("#history option")).to_have_count(2)

                def export(kind):
                    page.locator("#export-" + kind.lower()).click()
                    with page.expect_download() as result:
                        page.get_by_role("link", name="Baixar " + kind, exact=True).click()
                    target = folder / ("becky." + kind.lower())
                    result.value.save_as(target)
                    return target

                backup = export("JSON")
                envelope = json.loads(backup.read_text())
                self.assertEqual(envelope["characterId"], "becky")
                self.assertEqual(envelope["data"]["command"]["balance"], 7)
                watch = desktop.new_page()
                watch.goto(hub + "observatorio/")
                watch.evaluate("""async data => {
                    const { projectWatchSheet, renderWatchSheet } = await import('/js/observatorio-sheet-view.js');
                    const character = { id: 'becky', name: 'Becky', className: 'Comandante', theme: 'oceano' };
                    const view = document.body.appendChild(document.createElement('section'));
                    view.id = 'test-watch-view';
                    renderWatchSheet(view, character, projectWatchSheet(character, data));
                }""", envelope["data"])
                view = watch.locator("#test-watch-view")
                expect(view).to_contain_text("Comandante · Nível 2")
                expect(view).to_contain_text("7 / 10")
                self.assertEqual(view.locator("input, select, textarea").count(), 0)
                watch.close()
                html = export("HTML")
                self.assertNotIn("../assets/art/becky-vigilia.webp", html.read_text())
                page.locator("#command-minus").click()
                page.locator("#save-now").click()
                expect(page.locator("#history option")).to_have_count(3)
                page.locator("#history").select_option("1")
                page.locator("#restore").click()
                page.locator("#apply-backup").click()
                expect(page.locator("#command-balance")).to_have_value("7")
                page.locator("#import-file").set_input_files(backup)
                expect(page.locator("#backup-review")).to_be_visible()
                page.locator("#apply-backup").click()
                expect(page.locator("#command-balance")).to_have_value("7")
                page.wait_for_function("navigator.serviceWorker.controller !== null")
                self.assertTrue(page.evaluate("""async () => {
                    const name = (await caches.keys()).find(key => key.endsWith(':becky-local:14'));
                    return !!name && !!(await (await caches.open(name)).match(new URL('../assets/art/becky-vigilia.webp', location)));
                }"""))
                desktop.set_offline(True)
                page.reload()
                expect(page.locator("#command-balance")).to_have_value("7")
                page.locator("#command-operation").select_option("summon")
                page.locator("#command-entity").select_option("Argos")
                page.locator("#command-confirm").check()
                page.get_by_role("button", name="Registrar ação", exact=True).click()
                page.locator("#command-operation").select_option("Argos · Bolha de Fuga")
                page.locator("#command-confirm").check()
                page.locator("#command-ordered").check()
                page.get_by_role("button", name="Registrar ação", exact=True).click()
                expect(page.locator("#command-balance")).to_have_value("6")
                expect(page.locator("#command-status")).to_contain_text("Argos · Invocada")
                self.assertEqual(errors, [])
                self.assertEqual(external, [])
            with browser.new_context() as offline:
                offline.route("http://**/*", lambda route: route.abort())
                offline.route("https://**/*", lambda route: route.abort())
                page = offline.new_page()
                page.goto(html.as_uri())
                expect(page.locator("#command-balance")).to_have_value("7")

            for width in (320, 360, 390, 430):
                with self.subTest(width=width), browser.new_context(
                    viewport={"width": width, "height": 844}, has_touch=True, reduced_motion="reduce"
                ) as mobile:
                    page = mobile.new_page()
                    page.goto(hub + "fichas/becky.html")
                    expect(page.locator("#mobile-nav")).to_be_visible()
                    self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
                    page.get_by_role("link", name="Perícias", exact=True).tap()
                    expect(page.locator("tr.skill")).to_have_count(24)
                    expect(page.locator("#command-balance")).to_be_visible()


if __name__ == "__main__":
    unittest.main()
