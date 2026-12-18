"""Revisões locais de Nacht em perfis e origem HTTP descartáveis."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

from playwright.sync_api import expect, sync_playwright
from site_publico import prepare_local_preview
from test_sheet_storage import QuietHandler


def fill_number(locator, value):
    locator.fill(str(value))
    locator.blur()


class NachtBrowserTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder = Path(cls.enterClassContext(TemporaryDirectory(prefix="antaroth-nacht-test-")))
        prepare_local_preview(folder / "antaroth")
        server = cls.enterClassContext(ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=folder)))
        Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.shutdown)
        cls.host = f"http://127.0.0.1:{server.server_port}"
        cls.url = cls.host + "/antaroth/fichas/nacht.html"
        cls.playwright = cls.enterClassContext(sync_playwright())
        cls.engine = os.environ.get("ANTAROTH_TEST_BROWSER", "chromium")
        cls.browser = cls.enterClassContext(getattr(cls.playwright, cls.engine).launch())

    def open_sheet(self, context):
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("Math.random = () => 0.5")
        page.goto(self.url)
        expect(page.locator("#save-indicator")).to_have_text("Pronta")
        return page, errors

    def test_1_desktop_class_and_inventory(self):
        with self.browser.new_context(viewport={"width": 1440, "height": 1000}) as context:
            page, errors = self.open_sheet(context)
            expect(page.get_by_role("heading", level=1)).to_have_text("Nacht Morgen")
            expect(page.get_by_label("Nível", exact=True)).to_have_value("")
            expect(page.locator("#hunger")).to_have_value("")
            expect(page.locator("#classe")).to_have_count(0)
            expect(page.locator(".record-lines")).to_contain_text("Marcada")
            expect(page.get_by_text("Crônica")).to_have_count(0)
            for label, value in [("Nível", 9), ("Sentidos (SEN)", 2), ("Carisma (CAR)", 2), ("Força (FOR)", 1)]:
                fill_number(page.get_by_label(label, exact=True), value)
            fill_number(page.locator("#hunger"), 6)
            expect(page.locator("#hunger-maximum")).to_have_text("8")
            level = page.get_by_label("Nível", exact=True)
            level.fill("")
            level.press_sequentially("15")
            level.blur()
            expect(page.locator("#hunger-maximum")).to_have_text("10")
            expect(page.locator("#form-panel")).to_be_hidden()
            fill_number(level, 9)
            fill_number(page.locator("#hunger"), 0)
            page.locator("#power-catalog-panel > summary").click()
            picker = page.locator("#power-picker")
            expect(picker.locator("option")).to_have_count(19)
            picker.select_option("animal")
            expect(page.get_by_role("button", name="Selecionar poder")).to_be_disabled()
            for power in ("sede", "animal", "controlada"):
                picker.select_option(power)
                page.get_by_role("button", name="Selecionar poder").click()
            picker.select_option("animal")
            page.get_by_role("button", name="Assumir forma de morcego").click()
            expect(page.locator("#form-title")).to_have_text("Forma de morcego")
            page.once("dialog", lambda dialog: dialog.accept())
            page.get_by_role("button", name="Registrar saída da forma").click()
            page.get_by_label("Privação do desejo I", exact=True).select_option("controlada")
            picker.select_option("controlada")
            page.get_by_role("button", name="Assumir forma infame · +2 Fome").click()
            expect(page.locator("#form-title")).to_have_text("Forma infame")
            expect(page.locator("#hunger")).to_have_value("2")
            page.get_by_role("button", name="Próximo turno · +1 Fome").click()
            expect(page.locator("#hunger")).to_have_value("3")
            page.get_by_role("button", name="Sair da forma infame · ação completa").click()
            page.get_by_text("Alimentação e descanso", exact=True).click()
            page.get_by_role("button", name="Consumir sangue · 1d4").click()
            page.locator("#feed-dialog").get_by_role("checkbox", name="Confirmei o alvo", exact=False).check()
            page.locator("#feed-dialog").get_by_role("button", name="Confirmar").click()
            expect(page.locator("#hunger")).to_have_value("0")
            page.get_by_role("button", name="Adicionar item").click()
            editor = page.locator("#item-editor")
            editor.get_by_label("Nome").fill("Carga fictícia")
            editor.get_by_label("Quantidade").fill("4")
            editor.get_by_label("Espaços por unidade").fill("2")
            editor.get_by_role("button", name="Salvar item").click()
            expect(page.locator("#inventory-warning")).to_contain_text("7,5 m")
            edit = page.get_by_role("button", name="Editar Carga fictícia")
            page.locator("#inventory summary").click()
            edit.click()
            editor.get_by_label("Quantidade").fill("5")
            editor.get_by_role("button", name="Salvar item").click()
            expect(editor.locator("#item-feedback")).to_contain_text("ocupação")
            editor.get_by_role("button", name="Cancelar").click()
            expect(page.locator("#save-status")).to_contain_text("salva neste navegador")
            page.reload()
            expect(page.locator("#power-count")).to_have_text("3 / 8")
            expect(page.locator("#inventory-warning")).to_contain_text("Sobrecarga")
            self.assertEqual(errors, [])

    def test_2_mobile_touch(self):
        for width in (320, 360, 390, 430):
            with self.subTest(width=width):
                device = self.playwright.devices["iPhone 13" if self.engine == "webkit" else "Pixel 7"].copy()
                device.pop("default_browser_type")
                device.update(viewport={"width": width, "height": 844}, screen={"width": width, "height": 844},
                              reduced_motion="reduce")
                with self.browser.new_context(**device) as context:
                    page, errors = self.open_sheet(context)
                    self.assertGreaterEqual(page.locator("#hunger-plus").bounding_box()["height"], 44)
                    page.get_by_role("link", name="Perícias", exact=True).tap()
                    page.get_by_text("Perícias e proficiências", exact=True).tap()
                    expect(page.locator("#skill-catalog tr")).to_have_count(24)
                    expect(page.locator("#skill-catalog th").first).to_have_text("Acuidade")
                    page.get_by_role("link", name="Combate", exact=True).tap()
                    fill_number(page.locator("#hunger"), 1)
                    page.locator("#hunger-plus").tap()
                    expect(page.locator("#hunger")).to_have_value("2")
                    expect(page.locator("#save-indicator")).to_have_text("Salvo")
                    self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
                    self.assertEqual(errors, [])

    def test_3_restore_offline_round_trip_and_old_snapshot(self):
        with TemporaryDirectory() as folder, self.browser.new_context(accept_downloads=True) as context:
            page, errors = self.open_sheet(context)
            life = page.get_by_label("Vida atual")
            fill_number(life, 14)
            expect(page.locator("#history option")).to_have_count(2)
            fill_number(life, 10)
            expect(page.locator("#history option")).to_have_count(3)
            page.locator("#history").select_option("1")
            page.locator("#restore").click()
            expect(page.locator("#backup-preview")).to_contain_text('"life": 14')
            page.locator("#apply-backup").click()
            expect(life).to_have_value("14")

            def export(active, kind, name):
                active.locator("#export-" + kind).click()
                link = active.locator("#download-file")
                expect(link).to_be_visible()
                with active.expect_download() as event:
                    link.click()
                file = Path(folder) / name
                event.value.save_as(file)
                return file

            html = export(page, "html", "snapshot.html")
            backup = export(page, "json", "snapshot.json")
            envelope = json.loads(backup.read_text())
            self.assertEqual(envelope["characterId"], "nacht")
            self.assertEqual(envelope["data"]["resources"]["life"], 14)

            with self.browser.new_context(offline=True, accept_downloads=True) as disconnected:
                offline = disconnected.new_page()
                external = []
                offline.on("request", lambda request: external.append(request.url) if request.url.startswith("http") else None)
                offline.goto(html.as_uri())
                expect(offline.get_by_label("Vida atual")).to_have_value("14")
                expect(offline.locator("#save-status")).to_contain_text("Sessão offline")
                offline.locator("#export-html").click()
                fill_number(offline.get_by_label("Vida atual"), 16)
                with offline.expect_download() as stale:
                    offline.locator("#download-file").click()
                stale.value.delete()
                expect(offline.locator("#archive-feedback")).to_contain_text("mudou desde a preparação")
                recovered = export(offline, "html", "recovered.html")
                self.assertEqual(external, [])

            page.locator("#import-file").set_input_files(recovered)
            expect(page.locator("#backup-preview")).to_contain_text('"life": 16')
            page.locator("#apply-backup").click()
            expect(life).to_have_value("16")

            envelope["characterId"] = "nyara"
            page.locator("#import-file").set_input_files({"name": "foreign.json", "mimeType": "application/json",
                                                          "buffer": json.dumps(envelope).encode()})
            expect(page.locator("#archive-feedback")).to_contain_text("outro personagem")
            expect(life).to_have_value("16")
            self.assertEqual(errors, [])

    def test_4_cached_navigation_and_scope(self):
        with self.browser.new_context() as context:
            page, errors = self.open_sheet(context)
            page.wait_for_function("Boolean(navigator.serviceWorker.controller)")
            self.assertEqual(page.evaluate("navigator.serviceWorker.ready.then(reg => reg.scope)"), self.host + "/antaroth/")
            generation = page.evaluate("caches.keys()")
            self.assertTrue(any(key.endswith(":18") for key in generation))
            fill_number(page.locator("#hunger"), 2)
            expect(page.locator("#save-indicator")).to_have_text("Salvo")
            context.set_offline(True)
            self.assertEqual(page.reload().status, 200)
            expect(page.locator("#hunger")).to_have_value("2")
            for sheet in ("eblis", "nyara", "lexoh", "luccis", "becky"):
                url = self.host + "/antaroth/fichas/" + sheet + ".html"
                self.assertEqual(page.goto(url).status, 200)
                expect(page.locator("#save-status")).to_contain_text(re.compile(r"navegador|dispositivo"))
            self.assertEqual(errors, [])

    def test_5_concurrent_edit_preserves_draft_and_winning_revision(self):
        with self.browser.new_context(accept_downloads=True) as context:
            page, errors = self.open_sheet(context)
            other, other_errors = self.open_sheet(context)
            fill_number(page.get_by_label("Vida atual"), 14)
            expect(page.locator("#save-indicator")).to_have_text("Salvo")
            fill_number(other.get_by_label("Vida atual"), 9)
            expect(other.locator("#save-indicator")).to_have_text("Conflito entre abas")
            other.locator("#export-json").click()
            with other.expect_download() as event:
                other.locator("#download-file").click()
            self.assertEqual(json.loads(Path(event.value.path()).read_text())["data"]["resources"]["life"], 9)
            page.reload()
            expect(page.get_by_label("Vida atual")).to_have_value("14")
            expect(other.get_by_label("Vida atual")).to_have_value("9")
            self.assertEqual(errors + other_errors, [])


if __name__ == "__main__":
    unittest.main()
