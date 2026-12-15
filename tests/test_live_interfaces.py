"""Regressões de leitura ao vivo e conectividade com dados fictícios."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

from playwright.sync_api import expect, sync_playwright

from site_publico import prepare_local_preview
from test_eblis_sync_browser import QuietHandler


class LiveInterfacesTest(unittest.TestCase):
    def setUp(self):
        folder = Path(self.enterContext(TemporaryDirectory(prefix="antaroth-interface-")))
        site = folder / "site"
        prepare_local_preview(site)
        server = self.enterContext(ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=site)))
        Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        self.base = f"http://127.0.0.1:{server.server_port}/"
        browser = self.enterContext(self.enterContext(sync_playwright()).chromium.launch())
        context = self.enterContext(browser.new_context(viewport={"width": 980, "height": 700}, reduced_motion="reduce"))
        context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(self.base) else route.abort())
        self.page = context.new_page()
        self.page.goto(self.base + "fichas/nyara.html")

    def test_watch_revision_preserves_open_sections_focus_and_position(self):
        page = self.page
        page.add_style_tag(url=self.base + "css/observatorio-sheet-view.css")
        page.evaluate("""async () => {
            const { renderWatchSheet, projectWatchSheet } = await import('/js/observatorio-sheet-view.js');
            const { newNyara } = await import('/js/nyara-rules.js');
            const { characters } = await import('/data/characters.js');
            const character = characters.find(({id}) => id === 'nyara');
            const source = newNyara();
            source.resources.life = 18;
            source.notes = ('Nota fictícia. ').repeat(40);
            const dialog = document.body.appendChild(document.createElement('dialog'));
            dialog.className = 'watch-sheet-dialog';
            dialog.style.height = '410px';
            dialog.appendChild(document.createElement('button')).textContent = 'Fechar ficha';
            const content = dialog.appendChild(document.createElement('div'));
            const refresh = () => renderWatchSheet(content, character, projectWatchSheet(character, source),
                {preserveReading: true});
            refresh();
            dialog.showModal();
            const attributes = content.querySelector('[data-watch-section="Atributos"]');
            const skills = content.querySelector('[data-watch-section="Perícias"]');
            attributes.open = skills.open = true;
            const relativeTop = () => content.querySelector('[data-watch-section="Perícias"]')
                .getBoundingClientRect().top - dialog.getBoundingClientRect().top;
            dialog.scrollTop = relativeTop() - 15;
            skills.querySelector('summary').focus({preventScroll: true});
            window.oldReadingPosition = relativeTop();
            window.updateProjection = () => {
                source.resources.life = 14;
                source.conditions = 'Condição fictícia que aparece acima da posição de leitura.';
                refresh();
                return relativeTop();
            };
        }""")
        before = page.evaluate("window.oldReadingPosition")
        after = page.evaluate("window.updateProjection()")
        self.assertLessEqual(abs(after - before), 1)
        dialog = page.locator("dialog.watch-sheet-dialog")
        expect(dialog).to_contain_text("14")
        expect(dialog.locator('[data-watch-section="Atributos"]')).to_have_attribute("open", "")
        expect(dialog.locator('[data-watch-section="Perícias"]')).to_have_attribute("open", "")
        expect(dialog.locator('[data-watch-section="Perícias"] summary')).to_be_focused()

    def test_observer_messages_recover_connection_without_clearing_history_or_compose_status(self):
        page = self.page
        page.evaluate("""async () => {
            const { mountWatchComms } = await import('/js/observatorio-comms.js');
            const host = document.body.appendChild(document.createElement('section'));
            const opener = host.appendChild(document.createElement('button'));
            opener.id = 'watch-comms-open';
            opener.textContent = 'Comunicações';
            window.available = false;
            mountWatchComms(host, {
                request: async action => {
                    if (!window.available) throw Error('Falha fictícia de rede');
                    if (action === 'historyPage') throw Object.assign(Error('RPC legado'), {code: 'PGRST202'});
                    return action === 'audience' ? [{character_id: 'nyara'}]
                      : [{id: 'nota', kind: 'individual', recipient: 'nyara', body: 'Recado fictício',
                          created_at: '2026-12-14T12:00:00Z', pinned: false, receipts: []}];
                },
                selected: () => 'nyara',
                roster: new Map([['nyara', {name: 'Nyara'}]]),
            });
        }""")
        page.locator("#watch-comms-open").click()
        connection = page.locator("#watch-comms-connection")
        expect(connection).to_contain_text("indisponíveis")
        page.evaluate("window.available = true; dispatchEvent(new Event('online'))")
        expect(connection).to_be_empty()
        history = page.locator("#watch-comms-list")
        expect(history).to_contain_text("Recado fictício")
        page.locator("#watch-comms-text").fill("Rascunho de mensagem")
        page.evaluate("document.getElementById('watch-comms-status').textContent = 'Envio anterior confirmado.'")
        page.evaluate("window.available = false; dispatchEvent(new Event('online'))")
        expect(connection).to_contain_text("Últimas mensagens disponíveis")
        expect(history).to_contain_text("Recado fictício")
        page.evaluate("window.available = true; dispatchEvent(new Event('online'))")
        expect(connection).to_be_empty()
        expect(page.locator("#watch-comms-text")).to_have_value("Rascunho de mensagem")
        expect(page.locator("#watch-comms-status")).to_have_text("Envio anterior confirmado.")

    def test_player_messages_keep_the_last_read_and_clear_offline_status_after_recovery(self):
        page = self.page
        page.evaluate("""async () => {
            const { mountCharacterComms } = await import('/js/character-comms.js');
            mountCharacterComms({
                authenticated: true, accountId: 'fixture',
                onSessionChange() {},
                messages: async () => [{
                    id: 'recado', kind: 'individual', recipient: 'nyara', pinned: false, read_at: null,
                    body: 'Mensagem fictícia', created_at: '2026-12-14T12:00:00Z',
                }],
            });
        }""")
        page.get_by_role("button", name="Mensagens", exact=True).click()
        page.locator(".inbox-summary").click()
        expect(page.locator(".inbox-body")).to_have_text("Mensagem fictícia")
        page.evaluate("dispatchEvent(new Event('offline'))")
        expect(page.locator(".inbox-status")).to_contain_text("Últimas mensagens disponíveis")
        expect(page.locator(".inbox-body")).to_have_text("Mensagem fictícia")
        expect(page.locator(".inbox-confirm")).to_be_disabled()
        page.evaluate("dispatchEvent(new Event('online'))")
        expect(page.locator(".inbox-status")).to_have_text("1 mensagem não lida.")
        expect(page.locator(".inbox-confirm")).to_be_enabled()


if __name__ == "__main__":
    unittest.main()
