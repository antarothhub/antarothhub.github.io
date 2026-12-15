"""Valida transferência condicional, projeções e permissões em uma Câmara descartável."""
from contextlib import ExitStack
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
from test_becky_integration import new_becky
from test_eblis_sync_browser import QuietHandler
from test_luccis_integration import luccis
from test_observatorio_api import OBSERVE, OBSERVER_IDENTIFIER, WRITE, synthetic_sheets, write_payload
from test_supabase_pilot import Fixture, wait_for


PREDECESSOR = "20261214120000"
MIGRATION = ROOT / "supabase/migrations/20261214121000_antaroth_observatory_document_revisions.sql"


class ObservatoryRevisionsTest(unittest.TestCase):
    def test_updates_only_changed_revisions_and_removes_revoked_sheets(self):
        with ExitStack() as resources:
            db = resources.enter_context(Fixture(through=PREDECESSOR))
            documents = {**synthetic_sheets(), "luccis": luccis(), "becky": new_becky()}
            tokens = {}
            revisions = {id: 0 for id in documents}

            def save(id, sequence):
                document = documents[id]
                document["notes"] = f"{id} · anotação fictícia {sequence:03d}"
                operation = write_payload(id, document)
                operation["p_expected_revision"] = revisions[id]
                code, result = db.api(WRITE, "POST", operation, tokens[id])
                self.assertEqual((code, result.get("status")), (200, "saved"), result)
                revisions[id] = result["revision"]

            for id, document in documents.items():
                # Extensão compatível de 24 KiB para todas as fichas fictícias.
                document["extensaoFixture"] = ("Anotação sintética " * 1400).encode()[:24 * 1024].decode()
                email = id + "@antaroth.invalid"
                owner, password = db.create_confirmed_user(email)
                if id == "becky":
                    db.sql(f"update public.antaroth_sheets set owner_id = '{UUID(owner)}', "
                           "access_enabled = true where character_id = 'becky';")
                else:
                    self.assertEqual(db.link(id, owner), id)
                code, session = db.login(email, password)
                self.assertEqual(code, 200)
                tokens[id] = session["access_token"]
                save(id, 1)

            viewer, password = db.create_confirmed_user(OBSERVER_IDENTIFIER)
            db.sql(f"""
                insert into antaroth_private.observatory_operator (user_id) values ('{UUID(viewer)}');
                insert into antaroth_private.sheet_read_grants (reader_id, character_id)
                select '{UUID(viewer)}', character_id from public.antaroth_sheets where access_enabled;
            """)
            code, auth = db.login(OBSERVER_IDENTIFIER, password)
            self.assertEqual(code, 200)
            viewer_token = auth["access_token"]

            directory = Path(resources.enter_context(TemporaryDirectory(prefix="observatorio-revisoes-")))
            candidate = directory / "estabilizado"
            prepare_release(candidate, "vigilancia")
            sites = [candidate]
            previous = os.environ.get("ANTAROTH_OBSERVATORY_BASE")
            if previous:
                baseline = directory / "v16"
                prepare_release(baseline, "vigilancia")
                for name in ("observatorio-vigilancia.js", "observatorio-api.js"):
                    (baseline / "js" / name).write_bytes((Path(previous) / name).read_bytes())
                sites.insert(0, baseline)

            config = dict(url=db.url, publishableKey=db.anon, luccis=True, becky=True)
            for site in sites:
                (site / "observatorio/camara/config.js").write_text(
                    "export const observerConfig = " + json.dumps(config) + ";\n", encoding="utf-8")
                projection = site / "js/observatorio-sheet-view.js"
                source = projection.read_text(encoding="utf-8")
                method = "export function projectWatchSheet(character, document) {"
                self.assertEqual(source.count(method), 1)
                render = "export function renderWatchSheet(container, character, projection, { preserveReading = false } = {}) {"
                self.assertEqual(source.count(render), 1)
                source = source.replace(method, method + "\n  window.fixtureProjections++;")
                projection.write_text(source.replace(render, render + "\n  window.fixtureDialogRenders++;"), encoding="utf-8")

            server = resources.enter_context(ThreadingHTTPServer(
                ("127.0.0.1", 0), partial(QuietHandler, directory=directory)))
            Thread(target=server.serve_forever, daemon=True).start()
            resources.callback(server.shutdown)
            origin = f"http://127.0.0.1:{server.server_port}/"
            playwright = resources.enter_context(sync_playwright())
            browser = resources.enter_context(playwright.chromium.launch())

            def is_read(response):
                return response.url.endswith(OBSERVE) and response.request.method == "POST"

            def read_after(page, trigger):
                with page.expect_response(is_read) as received:
                    trigger()
                response = received.value
                self.assertEqual(response.status, 200)
                body = response.body()
                return len(body), json.loads(body)

            def focus(page):
                return page.evaluate("dispatchEvent(new Event('focus'))")

            def projected(page):
                return page.evaluate("window.fixtureProjections")

            def visit(site):
                context = resources.enter_context(browser.new_context(reduced_motion="reduce"))
                context.route("**/*", lambda route: route.continue_()
                              if route.request.url.startswith((origin, db.url + "/")) else route.abort())
                context.add_init_script("""window.fixtureProjections = 0;
                    window.fixtureDialogRenders = 0;
                    window.fixtureIntervals = [];
                    const setInterval0 = window.setInterval;
                    window.setInterval = (callback, milliseconds, ...args) => {
                        window.fixtureIntervals.push(milliseconds);
                        return setInterval0(callback, milliseconds, ...args);
                    };""")
                page = context.new_page()
                page.goto(origin + site.name + "/observatorio/?motion=still")
                page.locator("#watch-password").fill(password)
                first, rows = read_after(page, lambda: page.locator("#watch-enter").click())
                self.assertEqual({row["character_id"] for row in rows}, set(documents))
                self.assertTrue(all(row["document"] for row in rows))
                expect(page.locator("[data-observe]")).to_have_count(5)
                page.wait_for_function("window.fixtureIntervals.includes(16000)")
                self.assertEqual(projected(page), 5)
                page.locator("[data-open-sheet]").click()
                expect(page.get_by_role("dialog", name="Consulta somente leitura")).to_contain_text(documents["eblis"]["notes"])
                page.evaluate("""() => {
                    window.fixtureReadoutChanges = 0;
                    new MutationObserver(records => { window.fixtureReadoutChanges += records.length; })
                        .observe(document.querySelector('#reef-life'), { childList: true });
                }""")
                return page, first

            def scenario(page, sequence):
                steady, steady_rows = read_after(page, lambda: focus(page))
                page.evaluate("() => new Promise(resolve => requestAnimationFrame(resolve))")
                steady_dom = page.evaluate("[window.fixtureReadoutChanges, window.fixtureDialogRenders - 1]")
                # Exiba Eblis em uma consulta aberta e cheque a próxima revisão sem reabrir.
                save("eblis", sequence)
                changed, changed_rows = read_after(page, lambda: focus(page))
                expect(page.get_by_role("dialog", name="Consulta somente leitura")).to_contain_text(documents["eblis"]["notes"])
                total_dom = page.evaluate("[window.fixtureReadoutChanges, window.fixtureDialogRenders - 1]")
                changed_dom = [after - before for after, before in zip(total_dom, steady_dom)]
                return steady, steady_rows, changed, changed_rows, steady_dom, changed_dom

            if previous:
                old_page, initial = visit(sites[0])
                steady, _, changed, _, steady_dom, changed_dom = scenario(old_page, 2)
                self.assertEqual(projected(old_page), 15)
                self.assertEqual((steady_dom, changed_dom), ([1, 0], [1, 1]))
                print(f"v16: {initial}/{steady}/{changed} B (inicial/sem mudança/uma revisão); 5/5/5 projeções; 1 consulta/ciclo, 16 s.")
                print(f"v16: resumo/diálogo {steady_dom}/{changed_dom} (sem mudança/uma revisão).")
                old_page.context.close()

            db.apply_migration(MIGRATION)
            db.sql("notify pgrst, 'reload schema';")
            request = {"p_character_ids": list(documents), "p_known_revisions": {}}
            wait_for(lambda: db.api(OBSERVE, "POST", request, viewer_token)[0] == 200)
            for caller, rejected in ((None, (401, 403)), (tokens["nyara"], (403,)), (db.admin, (403,))):
                self.assertIn(db.api(OBSERVE, "POST", request, caller)[0], rejected)

            page, initial = visit(candidate)
            steady, steady_rows, changed, changed_rows, steady_dom, changed_dom = scenario(page, 3)
            self.assertEqual((steady_dom, changed_dom), ([0, 0], [1, 1]))
            self.assertTrue(all(row["unchanged"] and row["document"] is None for row in steady_rows))
            loaded = [row for row in changed_rows if row["document"] is not None]
            self.assertEqual([row["character_id"] for row in loaded], ["eblis"])
            self.assertEqual(projected(page), 6)
            self.assertLess(steady, 1024)
            self.assertLess(changed, initial / 2)
            print(f"Etapa 3: {initial}/{steady}/{changed} B (inicial/sem mudança/uma revisão); 5/0/1 projeções; 1 consulta/ciclo, 16 s.")
            print(f"Etapa 3: resumo/diálogo {steady_dom}/{changed_dom} (sem mudança/uma revisão).")

            db.sql("delete from antaroth_private.sheet_read_grants where character_id = 'eblis';")
            _, rows = read_after(page, lambda: focus(page))
            self.assertNotIn("eblis", [row["character_id"] for row in rows])
            expect(page.get_by_role("dialog", name="Consulta somente leitura")).to_be_hidden()
            expect(page.locator("[data-open-sheet]")).to_be_disabled()
            self.assertEqual(projected(page), 6)


if __name__ == "__main__":
    unittest.main()
