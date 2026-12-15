"""Preservação da ficha da Nyara em gravação, reenvio e restauração descartáveis."""
from copy import deepcopy
import unittest

from test_observatorio_api import HISTORY, SHEETS, WRITE, synthetic_sheets, write_payload
from test_supabase_pilot import Fixture


class DocumentCompatibilityTest(unittest.TestCase):
    def test_nyara_preserves_legacy_fields_and_custom_ability(self):
        with Fixture() as fixture:
            account, password = fixture.create_confirmed_user("nyara@antaroth.invalid")
            self.assertEqual(fixture.link("nyara", account), "nyara")
            status, session = fixture.login("nyara@antaroth.invalid", password)
            self.assertEqual(status, 200)
            token = session["access_token"]

            original = synthetic_sheets()["nyara"]
            original["lexohVersion"] = 1  # Campo legado tolerado pelo contrato existente.
            original["campanhaLegada"] = {"valor": "anotação fictícia"}
            original["entries"].append({
                "id": "habilidade-personalizada", "kind": "ability", "name": "Habilidade fictícia",
                "description": "Redação registrada pela jogadora", "ajusteLegado": {"valor": 2},
            })

            def save(operation, expected):
                code, result = fixture.api(WRITE, "POST", operation, token)
                self.assertEqual(code, 200, result)
                self.assertEqual((result["status"], result["revision"]), expected)

            first = write_payload("nyara", original)
            save(first, ("saved", 1))
            modified = deepcopy(original)
            modified["entries"][-1]["description"] = "Redação da revisão posterior"
            second = write_payload("nyara", modified)
            second["p_expected_revision"] = 1
            save(second, ("saved", 2))
            save(first, ("replay", 1))

            code, versions = fixture.api(HISTORY + "?character_id=eq.nyara&order=revision", token=token)
            self.assertEqual(code, 200)
            self.assertEqual([row["document"] for row in versions], [original, modified])
            restore = write_payload("nyara", versions[0]["document"])
            restore.update(p_expected_revision=2, p_reason="restore")
            save(restore, ("saved", 3))
            code, rows = fixture.api(SHEETS + "?character_id=eq.nyara", token=token)
            self.assertEqual(code, 200)
            self.assertEqual((rows[0]["revision"], rows[0]["document"]), (3, original))


if __name__ == "__main__":
    unittest.main()
