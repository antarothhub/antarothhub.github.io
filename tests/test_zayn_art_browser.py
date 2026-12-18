"""Enquadramento, salvamento e reabertura offline da arte dos Arquétipos."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

from playwright.sync_api import expect, sync_playwright

from site_publico import prepare_local_preview
from test_sheet_storage import QuietHandler


class ZaynArtBrowserTest(unittest.TestCase):
    def test_frame_modes_and_offline_backup(self):
        with TemporaryDirectory(prefix="antaroth-zayn-art-") as folder, sync_playwright() as playwright:
            output = Path(folder)
            site = output / "site"
            prepare_local_preview(site)
            handler = partial(QuietHandler, directory=site)
            with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
                Thread(target=server.serve_forever, daemon=True).start()
                try:
                    self.exercise(playwright, f"http://127.0.0.1:{server.server_port}/fichas/zayn.html", output)
                finally:
                    server.shutdown()

    def exercise(self, playwright, url, output):
        engine = os.getenv("ANTAROTH_TEST_BROWSER", "chromium")
        capture = os.getenv("ANTAROTH_ZAYN_ART_CAPTURES")
        with getattr(playwright, engine).launch() as browser:
            with browser.new_context(accept_downloads=True, viewport={"width": 1440, "height": 1024}) as context:
                page = context.new_page()
                page.goto(url)
                expect(page.locator(".tarot")).to_have_count(20)
                page.get_by_label("Nível", exact=True).fill("2")
                page.get_by_label("Sentidos (SEN)").fill("2")
                card = page.locator(".tarot").first
                card.click()
                page.get_by_role("button", name="Ativar carta").click()
                source = page.evaluate("""async () => {
                  const canvas = document.createElement('canvas');
                  canvas.width = 900;
                  canvas.height = 540;
                  const c = canvas.getContext('2d');
                  c.fillStyle = '#814948'; c.fillRect(0, 0, 900, 540);
                  c.strokeStyle = '#d4ad64'; c.lineWidth = 22; c.strokeRect(11, 11, 878, 518);
                  c.fillStyle = '#512179'; c.fillRect(28, 28, 844, 484);
                  for (let x=45; x<860; x+=13) {
                    c.beginPath(); c.arc(x, 270, 38 + x / 9, 0, Math.PI * 2);
                    c.lineWidth = 2; c.stroke();
                  }
                  return Array.from(new Uint8Array(await (await new Promise(r => canvas.toBlob(r))).arrayBuffer()));
                }""")
                payload = {"name": "amostra.png", "mimeType": "image/png", "buffer": bytes(source)}
                page.get_by_label("Imagem personalizada").set_input_files(payload)
                editor = page.locator("#card-image-editor")
                expect(editor).to_be_visible()
                expect(page.locator(".tarot img:visible")).to_have_count(0)
                preview = page.locator("#card-crop-preview")
                pixel = """(canvas, point) => Array.from(canvas.getContext('2d').getImageData(...point, 1, 1).data)"""
                self.assertNotEqual(preview.evaluate(pixel, [0, 0]), [234, 219, 195, 255])
                expect(page.get_by_label("Posição horizontal")).to_be_enabled()
                page.get_by_label("Zoom").focus()
                page.keyboard.press("ArrowRight")
                page.get_by_label("Posição horizontal").focus()
                page.keyboard.press("End")
                expect(page.get_by_label("Posição horizontal")).to_have_value("100")
                if capture:
                    page.screenshot(path=Path(capture) / "ilustracao-desktop.png")
                page.get_by_role("button", name="Aplicar imagem").click()
                expect(card.locator("[data-art-mode=illustration] img")).to_be_visible()
                page.get_by_label("Imagem personalizada").set_input_files(payload)
                expect(editor).to_be_visible()
                page.locator("#card-crop-mode").select_option("full")
                expect(page.get_by_label("Zoom")).to_have_attribute("max", "100")
                self.assertEqual(preview.evaluate(pixel, [0, 0]), [33, 22, 42, 255])
                self.assertNotEqual(preview.evaluate(pixel, [2, 90]), [33, 22, 42, 255])
                page.get_by_label("Zoom").focus()
                page.keyboard.press("Home")
                page.get_by_label("Posição vertical").focus()
                page.keyboard.press("End")
                expect(page.get_by_label("Posição vertical")).to_have_value("100")
                page.get_by_label("Zoom").focus()
                page.keyboard.press("End")
                page.get_by_label("Posição vertical").focus()
                page.keyboard.press("Home")
                page.get_by_role("button", name="Aplicar imagem").click()
                expect(card.locator("[data-art-mode=full] img")).to_be_visible()
                expect(page.locator("#card-count")).to_have_text("1 / 4")
                page.get_by_role("button", name="Reenquadrar imagem salva").click()
                expect(page.locator("#card-crop-mode")).to_have_value("full")
                page.get_by_role("button", name="Cancelar ajuste").click()
                page.get_by_role("button", name="Fechar carta").click()
                heights = page.locator(".tarot").evaluate_all(
                    "cards => [...new Set(cards.map(card => Math.round(card.getBoundingClientRect().height)))]")
                self.assertEqual(len(heights), 1)
                page.get_by_role("button", name="Salvar agora").click()
                expect(page.locator("#save-indicator")).to_have_text("Salvo")
                page.reload()
                expect(card.locator("[data-art-mode=full] img")).to_be_visible()
                for suffix in ("json", "html"):
                    page.locator("#export-" + suffix).click()
                    expect(page.locator("#download-file")).to_have_attribute("download", "zayn-antaroth." + suffix)
                    with page.expect_download() as download:
                        page.locator("#download-file").click()
                    download.value.save_as(output / ("backup." + suffix))
                snapshot = json.loads((output / "backup.json").read_text())
                art = snapshot["data"]["cardArt"]["coelho"]
                self.assertEqual(art["mode"], "full")
                self.assertEqual(snapshot["data"]["cartomante"]["active"], ["coelho"])
                print(f"{engine}: arte completa de amostra · {len(art['url']) * 3 // 4 // 1024} KiB aproximados")
                with browser.new_context(offline=True) as offline:
                    saved = offline.new_page()
                    saved.goto((output / "backup.html").as_uri())
                    expect(saved.locator(".tarot").first.locator("[data-art-mode=full] img")).to_be_visible()
                    saved.locator(".tarot").first.click()
                    saved.get_by_role("button", name="Reenquadrar imagem salva").click()
                    expect(saved.locator("#card-crop-mode")).to_have_value("full")
                page.locator("#import-file").set_input_files(output / "backup.html")
                page.get_by_role("button", name="Confirmar revisão").click()
                expect(card.locator("[data-art-mode=full] img")).to_be_visible()
                if engine == "chromium":
                    expect(page.locator("#offline-cache-status")).to_have_attribute("data-state", "ready")
                    context.set_offline(True)
                    page.reload()
                    expect(card.locator("[data-art-mode=full] img")).to_be_visible()
            for width in (320, 360, 390, 430):
                with browser.new_context(viewport={"width": width, "height": 844}, has_touch=True, is_mobile=True) as mobile:
                    page = mobile.new_page()
                    page.goto(url)
                    expect(page.locator(".tarot")).to_have_count(20)
                    page.locator(".tarot").first.tap()
                    page.get_by_label("Imagem personalizada").set_input_files(payload)
                    expect(page.locator("#card-crop-mode")).to_be_visible()
                    page.locator("#card-crop-mode").select_option("full")
                    self.assertTrue(page.evaluate("document.documentElement.scrollWidth === innerWidth"))
                    self.assertTrue(page.locator("#card-dialog").evaluate("el => el.scrollWidth <= el.clientWidth"))
                    if capture and width == 390:
                        page.wait_for_timeout(350) # Aguarda o destaque nativo do toque antes da captura.
                        page.screenshot(path=Path(capture) / "carta-completa-mobile.png")
