"""Verifica erros HTTP e a passagem entre duas gerações offline."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from unittest import TestCase

from playwright.sync_api import expect, sync_playwright

from offline_manifest import stamp_offline_worker
from site_publico import ROOT, copy_public_files


class ReleaseHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        path = self.path.partition("?")[0]
        if path == "/eblis-offline-worker.js":
            # Duas gerações da fixture podem ser gravadas no mesmo segundo.
            # O servidor de teste usa Last-Modified com resolução de segundos.
            del self.headers["If-Modified-Since"]
        override = self.server.overrides.get(path)
        if isinstance(override, bytes):
            self.send_response(200)
            self.send_header("Content-Type", "text/css")
            self.end_headers()
            self.wfile.write(override)
        elif override:
            self.send_error(override)
        else:
            super().do_GET()


class OfflineReleaseTest(TestCase):
    def start_site(self):
        directory = self.enterContext(TemporaryDirectory(prefix="antaroth-offline-release-"))
        site = Path(directory) / "site"
        copy_public_files(site)
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(ReleaseHandler, directory=site))
        server.overrides = {}
        Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        browser = self.enterContext(sync_playwright()).chromium.launch()
        self.addCleanup(browser.close)
        context = self.enterContext(browser.new_context())
        return site, server, context, f"http://127.0.0.1:{server.server_port}/"

    def test_http_503_and_404_fall_back_to_cached_resources(self):
        _, server, context, base = self.start_site()
        page = context.new_page()
        page.goto(base + "fichas/becky.html")
        expect(page.locator("#offline-cache-status")).to_have_attribute("data-state", "ready", timeout=15000)
        # O worker de desenvolvimento mantém a atualização por arquivo e faz fallback HTTP.
        server.overrides = {"/fichas/becky.html": 503, "/js/becky-online.js": 404}
        self.assertEqual(context.request.get(base + "fichas/becky.html").status, 503)
        self.assertEqual(context.request.get(base + "js/becky-online.js").status, 404)
        response = page.reload()
        self.assertEqual(response.status, 200)
        expect(page.locator("#save-status")).to_contain_text("dispositivo")

    def test_incomplete_candidate_never_mixes_generations(self):
        site, server, context, base = self.start_site()
        source = ROOT / "eblis-offline-worker.js"
        template = site / "fichas/becky.html"
        stylesheet = site / "css/becky.css"
        original_html = template.read_text(encoding="utf-8")
        original_css = stylesheet.read_text(encoding="utf-8")
        template.write_text(original_html.replace("<head>", '<head data-release="inicial">'), encoding="utf-8")
        stylesheet.write_text(original_css + "\n:root { --release-fixture: inicial; }", encoding="utf-8")
        stamp_offline_worker(site, source)
        page = context.new_page()
        second = context.new_page()
        url = base + "fichas/becky.html"
        for tab in (page, second):
            tab.goto(url)
            expect(tab.locator("#offline-cache-status")).to_have_attribute("data-state", "ready", timeout=15000)
        page.locator("#life").fill("12")
        page.locator("#save-now").click()
        expect(page.locator("#save-status")).to_contain_text("salva")
        initial_keys = page.evaluate("caches.keys()")
        self.assertEqual(len(initial_keys), 1)

        template.write_text(original_html.replace("<head>", '<head data-release="nova">'), encoding="utf-8")
        stylesheet.write_text(original_css + "\n:root { --release-fixture: nova; }", encoding="utf-8")
        stamp_offline_worker(site, source)
        # HTTP 200 com conteúdo antigo também torna a publicação parcial.
        server.overrides = {"/css/becky.css": (original_css + "\n:root { --release-fixture: inicial; }").encode()}
        page.evaluate("navigator.serviceWorker.getRegistration().then(reg => reg.update())")
        expect(page.locator("#offline-cache-status")).to_have_attribute("data-state", "error", timeout=15000)
        self.assertEqual(page.evaluate("caches.keys()"), initial_keys)
        page.reload()
        expect(page.locator("head")).to_have_attribute("data-release", "inicial")
        self.assertEqual(page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--release-fixture').trim()"), "inicial")
        expect(page.locator("#life")).to_have_value("12")

        server.overrides = {}
        page.evaluate("navigator.serviceWorker.getRegistration().then(reg => reg.update())")
        expect(page.locator("#offline-cache-status")).to_have_attribute("data-state", "waiting", timeout=15000)
        # Fechar uma aba não força a atualização enquanto a outra ainda estiver aberta.
        second.close()
        page.reload()
        expect(page.locator("head")).to_have_attribute("data-release", "inicial")
        expect(page.locator("#offline-cache-status")).to_have_attribute("data-state", "waiting")
        page.close()

        new = context.new_page()
        response = new.goto(url)
        self.assertEqual(response.status, 200)
        expect(new.locator("#offline-cache-status")).to_have_attribute("data-state", "ready", timeout=15000)
        new.reload()
        expect(new.locator("head")).to_have_attribute("data-release", "nova")
        self.assertEqual(new.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--release-fixture').trim()"), "nova")
        expect(new.locator("#life")).to_have_value("12")
        self.assertNotEqual(new.evaluate("caches.keys()"), initial_keys)
        self.assertEqual(len(new.evaluate("caches.keys()")), 1)
