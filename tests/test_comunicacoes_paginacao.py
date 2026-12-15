"""Exercise pagination, receipts and transfer sizes with disposable Supabase services."""
import json
from subprocess import run
import unittest
from urllib.request import Request, urlopen

from test_comunicacoes_api import message, rpc
from test_observatorio_api import CHARACTERS, OBSERVER_IDENTIFIER, prepare_observatory
from test_supabase_pilot import Fixture, ROOT


def read_payload(fixture, action, body, token):
    request = Request(
        fixture.url + "/rest/v1/rpc/antaroth_comms_" + action,
        json.dumps(body).encode(),
        {"apikey": fixture.anon, "Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(request, timeout=8) as response:
        raw = response.read()
    return len(raw), json.loads(raw)


class CommunicationsPaginationTest(unittest.TestCase):
    def test_migration_preserves_hosted_shape_admin_grant(self):
        migrations = ROOT / "supabase/migrations"
        migration = migrations / "20261214122000_antaroth_comms_pagination.sql"
        with Fixture(through="20261214121000") as fixture:
            fixture.sql("""
                create role fixture_grantor nologin;
                create role fixture_executor login createrole createdb;
                grant antaroth_comms_agent to fixture_grantor with admin true;
                set role fixture_grantor;
                grant antaroth_comms_agent to fixture_executor with
                    admin true, inherit false, set false granted by fixture_grantor;
                reset role;
                grant create on schema public to fixture_executor;
                alter schema antaroth_private owner to fixture_executor;
                alter table antaroth_private.comms_receipts owner to fixture_executor;
            """)
            membership_query = """
                select grantor::regrole::text, admin_option, inherit_option, set_option
                from pg_auth_members where member = 'fixture_executor'::regrole
                  and roleid = 'antaroth_comms_agent'::regrole order by 1
            """
            expected = "fixture_grantor|t|f|f"
            self.assertEqual(fixture.sql(membership_query), expected)
            result = run([fixture.pg / "psql", "-XqAt", "-v", "ON_ERROR_STOP=1",
                          fixture.dsn("fixture_executor"), "-f", migration],
                         capture_output=True, text=True, env=fixture.env)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(fixture.sql(membership_query), expected)
            self.assertEqual(fixture.sql("""
                select has_schema_privilege('antaroth_comms_agent', 'antaroth_private', 'CREATE'),
                  has_function_privilege('authenticated', 'public.antaroth_comms_history_page(integer,text)', 'EXECUTE'),
                  has_function_privilege('anon', 'public.antaroth_comms_history_page(integer,text)', 'EXECUTE')
            """), "f|t|f")

    def test_receipts_authorization_order_and_response_size(self):
        with Fixture() as fixture:
            unauthorized = fixture.sql("""
                select count(*) from unnest(array['anon','service_role']) role_name
                cross join unnest(array[
                  'public.antaroth_comms_history_page(integer,text)',
                  'public.antaroth_comms_inbox_page(text,integer,text)',
                  'antaroth_private.comms_history_page(integer,text)',
                  'antaroth_private.comms_inbox_page(text,integer,text)'
                ]) signature
                where has_function_privilege(role_name, signature, 'EXECUTE');
            """)
            self.assertEqual(unauthorized, "0")
            config = prepare_observatory(fixture)
            _, session = fixture.login(OBSERVER_IDENTIFIER, config["password"])
            observer = session["access_token"]
            players = {
                name: fixture.login(user["identifier"], user["password"])[1]["access_token"]
                for name, user in config["players"].items()
            }
            eblis = players["eblis"]
            nyara = players["nyara"]
            stamp = "Carta fictícia à tripulação. " * 10
            identifiers = []
            for index in range(120):
                row = message("general", f"{index}: {stamp}", audience=list(CHARACTERS))
                status, result = rpc(fixture, "send", row, observer)
                self.assertEqual(status, 200)
                identifiers.append(result["id"])
            private = message("individual", "Recado privado fictício.", "nyara")
            self.assertEqual(rpc(fixture, "send", private, observer)[0], 200)
            self.assertEqual(rpc(fixture, "pin", {"p_id": identifiers[0], "p_pinned": True}, observer)[0], 200)
            # Fixa as datas da base descartável para reproduzir a medição de bytes. A dupla no
            # minuto 100 exercita o desempate pelo identificador entre registros da mesma data.
            fixture.sql("""
                update antaroth_private.comms_messages
                set created_at = '2026-12-14T12:00:00Z'::timestamptz + interval '1 minute' * case kind
                  when 'general' then case split_part(body, ':', 1)::int
                    when 101 then 100 else split_part(body, ':', 1)::int end
                  else 120 end;
            """)

            history_args = {"p_page": 1, "p_known": None}
            inbox_args = dict(history_args, p_character_id="eblis")
            summary_args = dict(inbox_args, p_page=0)
            history_before, legacy_history = read_payload(fixture, "history", {}, observer)
            audience_before, audience = read_payload(fixture, "audience", {}, observer)
            inbox_before, legacy_inbox = read_payload(fixture, "inbox", {"p_character_id": "eblis"}, eblis)
            history_after, history = read_payload(fixture, "history_page", history_args, observer)
            inbox_after, inbox = read_payload(fixture, "inbox_page", inbox_args, eblis)
            summary_after, summary = read_payload(fixture, "inbox_page", summary_args, eblis)

            self.assertEqual(len(legacy_history), 121)
            self.assertEqual(len(legacy_inbox), 120)
            self.assertEqual(history["messages"], legacy_history[:20])
            self.assertEqual(inbox["messages"], legacy_inbox[:20])
            self.assertEqual(history["audience"], audience)
            self.assertEqual(history["messages"][0]["id"], identifiers[0])
            self.assertEqual(inbox["messages"][0]["id"], identifiers[0])
            self.assertEqual((summary["unread"], summary["messages"], summary["has_more"]), (120, [], False))
            self.assertEqual(summary["newest_unread"], legacy_inbox[1]["created_at"])
            self.assertEqual([row["id"] for row in legacy_inbox[19:21]], sorted(identifiers[100:102]))

            history_repeat, same_history = read_payload(fixture, "history_page", dict(history_args, p_known=history["tag"]), observer)
            inbox_repeat, same_inbox = read_payload(fixture, "inbox_page", dict(inbox_args, p_known=inbox["tag"]), eblis)
            summary_repeat, same_summary = read_payload(fixture, "inbox_page", dict(summary_args, p_known=summary["tag"]), eblis)
            self.assertEqual(same_history, {"tag": history["tag"], "unchanged": True})
            self.assertEqual(same_inbox, {"tag": inbox["tag"], "unchanged": True})
            self.assertEqual(same_summary, {"tag": summary["tag"], "unchanged": True})
            self.assertLess(history_after, (history_before + audience_before) / 4)
            self.assertLess(inbox_after, inbox_before / 4)
            self.assertLess(summary_after, 200)
            print("\nCorpos HTTP brutos em bytes (sem compressão ou cabeçalhos, 120 coletivas e 1 privada) "
                  f"Alice {history_before + audience_before}/{history_after}/{history_repeat}; "
                  f"caixa aberta {inbox_before}/{inbox_after}/{inbox_repeat}; "
                  f"caixa fechada {inbox_before}/{summary_after}/{summary_repeat} "
                  "(v16 / primeira consulta paginada / consulta sem mudança).")

            for action, args, token, legacy in (
                ("history_page", history_args, observer, legacy_history),
                ("inbox_page", inbox_args, eblis, legacy_inbox),
            ):
                recovered = []
                for page in range(1, (len(legacy) + 19) // 20 + 1):
                    status, result = rpc(fixture, action, dict(args, p_page=page), token)
                    self.assertEqual(status, 200)
                    self.assertLessEqual(len(result["messages"]), 20)
                    self.assertEqual(result["has_more"], page * 20 < len(legacy))
                    recovered.extend(result["messages"])
                self.assertEqual(recovered, legacy)
                self.assertEqual(rpc(fixture, action, dict(args, p_page=-1), token)[0], 400)

            for token, expected in ((None, 401), (nyara, 403)):
                self.assertEqual(rpc(fixture, "history_page", dict(history_args, p_known=history["tag"]), token)[0], expected)
            for token, expected in ((None, 401), (nyara, 403), (observer, 403)):
                for args in (inbox_args, summary_args):
                    self.assertEqual(rpc(fixture, "inbox_page", dict(args, p_known=inbox["tag"]), token)[0], expected)

            status, confirmation = rpc(fixture, "read", {"p_character_id": "eblis", "p_id": identifiers[0]}, eblis)
            self.assertEqual(status, 200)
            _, updated_history = rpc(fixture, "history_page", dict(history_args, p_known=history["tag"]), observer)
            _, updated_inbox = rpc(fixture, "inbox_page", dict(inbox_args, p_known=inbox["tag"]), eblis)
            _, updated_summary = rpc(fixture, "inbox_page", dict(summary_args, p_known=summary["tag"]), eblis)
            self.assertEqual(updated_history["messages"][0]["receipts"][0],
                             {"character_id": "eblis", "read_at": confirmation["read_at"]})
            self.assertEqual(updated_inbox["messages"][0]["read_at"], confirmation["read_at"])
            self.assertEqual(updated_summary["unread"], 119)
            self.assertEqual(rpc(fixture, "inbox_page", dict(inbox_args, p_character_id="nyara"), nyara)[1]["unread"], 121)
            self.assertEqual(fixture.api("/auth/v1/logout?scope=local", "POST", {}, eblis)[0], 204)
            self.assertEqual(rpc(fixture, "inbox_page", dict(inbox_args, p_known=updated_inbox["tag"]), eblis)[0], 403)


if __name__ == "__main__":
    unittest.main()
