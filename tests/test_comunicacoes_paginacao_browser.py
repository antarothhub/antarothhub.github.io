"""Check polling, bounded rendering and keyboard navigation in Chromium."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

from playwright.sync_api import expect, sync_playwright

from site_publico import prepare_local_preview
from test_eblis_sync_browser import QuietHandler


class CommunicationsPaginationBrowserTest(unittest.TestCase):
    def test_desktop_history_and_mobile_inbox_only_render_changed_pages(self):
        directory = Path(self.enterContext(TemporaryDirectory(prefix="antaroth-comms-browser-"))) / "site"
        prepare_local_preview(directory)
        server = self.enterContext(ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=directory)))
        Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        base = f"http://127.0.0.1:{server.server_port}/"
        browser = self.enterContext(self.enterContext(sync_playwright()).chromium.launch())
        context = self.enterContext(browser.new_context(viewport={"width": 980, "height": 730}, reduced_motion="reduce", has_touch=True))
        context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
        page = context.new_page()
        page.goto(base + "fichas/nyara.html")
        page.evaluate("""async () => {
            const { mountWatchComms } = await import('/js/observatorio-comms.js');
            window.fixtures = Array.from({ length: 22 }, (_, n) => ({
                id: String(n), created_at: new Date(Date.UTC(2026, 11, 14, 12, n)).toJSON(),
                body: `Recado fictício ${n}`, recipient: 'nyara', kind: 'individual', pinned: n === 0,
                receipts: [{ character_id: 'nyara', read_at: null }], read_at: null,
            })).sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.created_at) - Date.parse(a.created_at));
            const host = document.body.appendChild(document.createElement('section'));
            const opener = host.appendChild(document.createElement('button'));
            opener.id = 'watch-comms-open';
            opener.textContent = 'Comunicações';
            window.watchQueries = [];
            window.tag = 'a';
            window.watchTimer = null;
            window.nativeSetInterval = window.setInterval;
            window.setInterval = (callback, ms) => {
                window.watchTimer = { callback, ms };
                return 0;
            };
            mountWatchComms(host, {
                request: async (action, { p_page, p_known, p_id, p_pinned }) => {
                    if (action === 'pin') {
                        const row = fixtures.find(message => message.id === p_id);
                        row.pinned = p_pinned;
                        fixtures.sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.created_at) - Date.parse(a.created_at));
                        tag += 'p';
                        return row;
                    }
                    if (action !== 'historyPage') throw Error('RPC inesperado');
                    watchQueries.push({ page: p_page, known: p_known });
                    const current = tag + p_page;
                    if (p_known === current) return { unchanged: true, tag: current };
                    return { audience: [{ character_id: 'nyara' }], tag: current, has_more: p_page < 2,
                        messages: structuredClone(fixtures.slice((p_page - 1) * 20, p_page * 20)) };
                },
                selected: () => 'nyara',
                roster: new Map([['nyara', { name: 'Nyara' }]]),
            });
            window.watchRenders = 0;
            new MutationObserver(records => watchRenders += records.length).observe(
                document.getElementById('watch-comms-list'), { childList: true });
        }""")
        page.locator("#watch-comms-open").click()
        history = page.locator("#watch-comms-list > li")
        expect(history).to_have_count(20)
        expect(history.first).to_contain_text("Recado fictício 0")
        self.assertEqual(page.evaluate("watchTimer.ms"), 30000)
        self.assertEqual(page.evaluate("watchRenders"), 1)
        page.evaluate("watchTimer.callback()")
        page.wait_for_function("watchQueries.some(query => query.known === 'a1')")
        self.assertEqual(page.evaluate("watchRenders"), 1)
        page.locator("#watch-comms-older").focus()
        page.keyboard.press("Enter")
        expect(history).to_have_count(2)
        expect(page.locator("#watch-comms-newer")).to_be_focused()
        history.last.get_by_role("button", name="Fixar", exact=True).click()
        expect(page.locator("#watch-comms-status")).to_have_text("Mensagem fixada.")
        page.wait_for_function("watchQueries.at(-1).known === 'a2'")
        page.locator("#watch-comms-newer").click()
        expect(history).to_have_count(20)
        expect(history.first).to_contain_text("Recado fictício 1")
        page.evaluate("""async () => {
            fixtures[0].read_at = fixtures[0].receipts[0].read_at = new Date().toJSON();
            tag += 'r';
            await watchTimer.callback();
        }""")
        expect(history.first).to_contain_text("Leitura confirmada")
        self.assertEqual(page.evaluate("watchRenders"), 5)
        page.get_by_role("button", name="Fechar comunicações").click()
        page.set_viewport_size({"width": 320, "height": 640})
        page.evaluate("""async () => {
            const { mountCharacterComms } = await import('/js/character-comms.js');
            window.playerQueries = [];
            window.playerTag = 'b';
            window.playerRevoked = false;
            window.playerTimer = null;
            window.setInterval = (callback, ms) => {
                window.playerTimer = { callback, ms };
                return 0;
            };
            mountCharacterComms({
                authenticated: true, accountId: 'fixture', onSessionChange() {},
                async messages(account, signal, { number, tag }) {
                    playerQueries.push({ number, tag });
                    if (playerRevoked) throw Object.assign(new Error('Sem permissão.'), { code: 'ACCESS_DENIED' });
                    const current = playerTag + number;
                    if (tag === current) return { unchanged: true, tag };
                    const unread = fixtures.filter(row => row.read_at === null);
                    return { page: number, tag: current, has_more: number === 1, unread: unread.length,
                        newest_unread: unread.reduce((latest, row) => row.created_at > latest ? row.created_at : latest, ''),
                        messages: number ? structuredClone(fixtures.slice((number - 1) * 20, number * 20)) : [] };
                },
                async confirmMessage(id) {
                    const row = fixtures.find(message => message.id === id);
                    row.read_at = new Date().toJSON();
                    playerTag += 'r';
                    return { id, read_at: row.read_at };
                },
            });
            window.setInterval = nativeSetInterval;
            window.playerRenders = 0;
            new MutationObserver(records => playerRenders += records.length).observe(
                document.querySelector('.inbox-list'), { childList: true });
        }""")
        expect(page.locator(".inbox-count")).to_have_text("21")
        self.assertEqual(page.evaluate("playerQueries.at(-1).number"), 0)
        self.assertEqual(page.evaluate("playerTimer.ms"), 30000)
        page.get_by_role("button", name="Mensagens", exact=True).click()
        entries = page.locator(".inbox-entry")
        expect(entries).to_have_count(20)
        before = page.evaluate("playerRenders")
        page.evaluate("playerTimer.callback()")
        page.wait_for_function("playerQueries.some(query => query.tag === 'b1')")
        self.assertEqual(page.evaluate("playerRenders"), before)
        older = page.get_by_role("button", name="Mais antigas")
        older.focus()
        page.keyboard.press("Enter")
        expect(entries).to_have_count(2)
        expect(page.get_by_role("button", name="Mais recentes")).to_be_focused()
        self.assertTrue(page.evaluate("""() => {
            const dialog = document.querySelector('.inbox-dialog');
            return dialog.scrollWidth <= dialog.clientWidth;
        }"""))
        entries.first.locator("summary").click()
        entries.first.get_by_role("button", name="Confirmar leitura").click()
        expect(entries.first.locator(".inbox-read")).to_have_text("Leitura confirmada")
        expect(page.locator(".inbox-status")).to_have_text("20 mensagens não lidas.")
        page.get_by_role("button", name="Mais recentes").tap()
        expect(entries).to_have_count(20)
        page.get_by_role("button", name="Fechar", exact=True).click()
        page.wait_for_function("playerQueries.at(-1).number === 0")
        page.get_by_role("button", name="Mensagens", exact=True).click()
        expect(entries).to_have_count(20)
        page.evaluate("""async () => {
            playerRevoked = true;
            await playerTimer.callback();
        }""")
        expect(page.locator(".inbox-dialog")).to_be_hidden()
        expect(page.locator(".inbox-trigger")).to_be_hidden()
        expect(entries).to_have_count(0)


if __name__ == "__main__":
    unittest.main()
