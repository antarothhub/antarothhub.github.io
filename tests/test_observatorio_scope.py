"""Compatibilidade da Câmara com uma sexta concessão em serviços descartáveis."""
from contextlib import ExitStack
from functools import partial
from http.server import ThreadingHTTPServer
import json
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
from test_observatorio_api import OBSERVE, OBSERVER_IDENTIFIER, WRITE, synthetic_sheets, write_payload
from test_supabase_pilot import Fixture, wait_for


PREDECESSOR = "20261213153248"
MIGRATION = ROOT / "supabase/migrations/20261214120000_antaroth_observatory_projection_scope.sql"
SIXTH = "fixture-six"


class ObservatoryScopeTest(unittest.TestCase):
    def test_sixth_grant_preserves_current_and_legacy_views(self):
        with ExitStack() as stack:
            fixture = stack.enter_context(Fixture(through=PREDECESSOR))
            documents = {**synthetic_sheets(),
                         "luccis": {**luccis(), "notes": "Estudo fictício"},
                         "becky": {**new_becky(), "notes": "Diário fictício"}}
            player_token = None
            for character, document in documents.items():
                email = character + "@antaroth.invalid"
                owner, password = fixture.create_confirmed_user(email)
                if character == "becky":
                    fixture.sql(f"update public.antaroth_sheets set owner_id = '{UUID(owner)}', "
                                "access_enabled = true where character_id = 'becky';")
                else:
                    self.assertEqual(fixture.link(character, owner), character)
                status, auth = fixture.login(email, password)
                self.assertEqual(status, 200, auth)
                player_token = auth["access_token"]
                status, saved = fixture.api(WRITE, "POST", write_payload(character, document), player_token)
                self.assertEqual((status, saved.get("revision")), (200, 1), saved)

            sixth_id, _ = fixture.create_confirmed_user("fixture-six@antaroth.invalid")
            observer_id, observer_password = fixture.create_confirmed_user(OBSERVER_IDENTIFIER)
            fixture.sql(f"""
                alter table public.antaroth_sheets drop constraint antaroth_sheets_character_id_check;
                insert into public.antaroth_sheets (character_id, owner_id, access_enabled)
                  values ('{SIXTH}', '{UUID(sixth_id)}', true);
                insert into antaroth_private.observatory_operator (user_id) values ('{UUID(observer_id)}');
                insert into antaroth_private.sheet_read_grants (reader_id, character_id)
                  select '{UUID(observer_id)}', character_id from public.antaroth_sheets where access_enabled;
            """)
            status, auth = fixture.login(OBSERVER_IDENTIFIER, observer_password)
            self.assertEqual(status, 200, auth)
            observer_token = auth["access_token"]
            expected = set(documents)

            def read(payload, token=observer_token):
                return fixture.api(OBSERVE, "POST", payload, token)

            def access(payload):
                status, rows = read(payload)
                self.assertEqual(status, 200, rows)
                return {row["character_id"]: row for row in rows}

            def snapshot():
                return fixture.sql("""
                    select md5(string_agg(to_jsonb(s)::text, ',' order by character_id))
                    from public.antaroth_sheets s;
                    select md5(string_agg(to_jsonb(v)::text, ',' order by character_id, revision))
                    from public.antaroth_sheet_versions v;
                    select md5(string_agg(to_jsonb(g)::text, ',' order by character_id, reader_id))
                    from antaroth_private.sheet_read_grants g;
                """)

            before = snapshot()
            legacy_request = {"p_include_becky": True}
            scoped_request = {"p_character_ids": list(documents)}
            initial = access(legacy_request)
            self.assertEqual(set(initial), expected | {SIXTH})
            self.assertEqual(read(scoped_request)[1]["code"], "PGRST202")

            directory = Path(stack.enter_context(TemporaryDirectory(prefix="observatorio-escopo-")))
            for mode in ("vigilancia", "comunicacoes"):
                site = directory / mode
                prepare_release(site, mode)
                disposable = dict(url=fixture.url, publishableKey=fixture.anon)
                player_config = "{ ...eblisOfficialConfig, communications: true }" if mode == "comunicacoes" else "eblisOfficialConfig"
                (site / "js/eblis-cloud-config.js").write_text(
                    f"export const eblisOfficialConfig = {json.dumps(disposable)};\n"
                    f"export const eblisCloudConfig = {player_config};\n", encoding="utf-8")
                stamp_offline_worker(site, ROOT / "eblis-offline-worker.js", PUBLIC_FILES)
            server = stack.enter_context(ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=directory)))
            Thread(target=server.serve_forever, daemon=True).start()
            stack.callback(server.shutdown)
            origin = f"http://127.0.0.1:{server.server_port}"
            pw = stack.enter_context(sync_playwright())
            browser = stack.enter_context(pw.chromium.launch())

            def open_with_five_grants(mode, expect_fallback):
                with browser.new_context(reduced_motion="reduce", viewport={"width": 1440, "height": 900}) as context:
                    context.route("**/*", lambda route: route.continue_()
                                  if route.request.url.startswith((origin + "/", fixture.url + "/")) else route.abort())
                    page = context.new_page()
                    requests = []
                    page.on("request", lambda request: requests.append(request.post_data_json)
                            if request.url.endswith(OBSERVE) else None)
                    page.goto(f"{origin}/{mode}/observatorio/?motion=still")
                    for character in documents:
                        actual = page.evaluate("""async id => {
                            const module = await import('../js/' + id + '-cloud-config.js');
                            const config = module[id + 'CloudConfig'];
                            return [config?.url, config?.communications === true];
                        }""", character)
                        self.assertEqual(actual, [fixture.url, mode == "comunicacoes"])
                    page.locator("#watch-password").fill(observer_password)
                    page.locator("#watch-enter").click()
                    expect(page.locator("[data-observe]")).to_have_count(7)
                    if mode == "comunicacoes":
                        expect(page.locator("#watch-comms-open")).to_be_visible()
                    else:
                        expect(page.locator("#watch-comms-open")).to_be_hidden()
                    for character in documents:
                        page.locator(f'[data-observe="{character}"]').click()
                        page.locator("[data-open-sheet]").click()
                        projection = page.get_by_role("dialog", name="Consulta somente leitura")
                        expect(projection).to_contain_text(documents[character]["notes"])
                        self.assertEqual(projection.locator("input, textarea, select").count(), 0)
                        projection.get_by_role("button", name="Fechar ficha").click()
                    page.locator('[data-observe="nacht"]').click()
                    expect(page.locator("[data-open-sheet]")).to_be_disabled()
                    self.assertEqual(set(requests[0]["p_character_ids"]), expected | {"nacht", "zayn"})
                    self.assertEqual(legacy_request in requests, expect_fallback)

            # A v14 da base pode devolver uma linha desconhecida no fallback.
            open_with_five_grants("vigilancia", expect_fallback=True)

            fixture.apply_migration(MIGRATION)
            fixture.sql("notify pgrst, 'reload schema';")
            wait_for(lambda: read(scoped_request)[0] == 200)
            self.assertEqual(snapshot(), before)
            self.assertEqual(set(access({})), expected - {"becky"})
            self.assertEqual(set(access({"p_include_becky": False})), expected - {"becky"})
            self.assertEqual(set(access(legacy_request)), expected)
            self.assertEqual(access(scoped_request), {character: initial[character] for character in documents})
            self.assertEqual(set(access({"p_character_ids": [*documents, SIXTH]})), expected | {SIXTH})
            self.assertIn(read(scoped_request, None)[0], (401, 403))
            self.assertEqual(read(scoped_request, player_token)[0], 403)
            self.assertEqual(read(scoped_request, fixture.admin)[0], 403)
            open_with_five_grants("vigilancia", expect_fallback=False)
            open_with_five_grants("comunicacoes", expect_fallback=False)
            fixture.sql(f"delete from antaroth_private.sheet_read_grants where character_id = '{SIXTH}';")
            self.assertEqual(access({"p_character_ids": [SIXTH]}), {})
