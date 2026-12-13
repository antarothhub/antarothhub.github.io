from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from site_publico import PLAYERS, ROOT, prepare_release


class SitePublicoTest(unittest.TestCase):
    def test_release_modes_keep_experiments_out_and_player_configs_intact(self):
        with TemporaryDirectory() as directory:
            for mode in ("fichas", "vigilancia", "comunicacoes"):
                with self.subTest(mode=mode):
                    site = Path(directory) / mode / "antaroth-hub"
                    prepare_release(site, mode)
                    self.assertFalse((site / "observatorio/laboratorio").exists())
                    for private in ("tests", "docs", "supabase", "backups", ".codex", ".git"):
                        self.assertFalse((site / private).exists())
                    entrance = (site / "observatorio/index.html").read_text()
                    self.assertNotIn("demonstracao", entrance)
                    self.assertNotIn("sample-sheet", entrance)
                    self.assertIn('id="watch-password"', entrance)
                    inventory_rules = Path("js/sheet-inventory.js")
                    self.assertEqual((site / inventory_rules).read_bytes(), (ROOT / inventory_rules).read_bytes())
                    config = (site / "observatorio/camara/config.js").read_text()
                    self.assertEqual("observerConfig = null" in config, mode == "fichas")
                    self.assertEqual("communications: true" in config, mode == "comunicacoes")
                    roster = (site / "data/characters.js").read_text()
                    worker = (site / "eblis-offline-worker.js").read_text()
                    for character in ("luccis", "becky"):
                        player_config = (site / f"js/{character}-cloud-config.js").read_text()
                        self.assertEqual(f"{character}CloudConfig = null" in player_config, mode != "comunicacoes")
                        self.assertEqual("communications: true" in player_config, mode == "comunicacoes")
                        self.assertEqual(f"{character}: true" in config, mode == "comunicacoes")
                        self.assertIn(f"sheetUrl: './fichas/{character}.html'", roster)
                    for path in ("fichas/luccis.html", "assets/art/luccis-astrum.webp", "js/luccis-abilities.js",
                                 "fichas/becky.html", "assets/art/becky-vigilia.webp", "css/becky.css",
                                 "js/becky-page.js", "js/becky-online.js", "js/becky-offline.js", "js/becky-rules.js",
                                 "js/becky-cloud-config.js"):
                        self.assertTrue((site / path).is_file())
                        self.assertIn(path, worker)
                    self.assertNotIn("becky-carta.webp", worker)
                    self.assertFalse((site / "assets/art/becky-carta.webp").exists())
                    for character in PLAYERS:
                        path = Path(f"js/{character}-cloud-config.js")
                        published = (site / path).read_text()
                        if mode == "comunicacoes":
                            self.assertIn("communications: true", published)
                        else:
                            self.assertEqual(published, (ROOT / path).read_text())
                        self.assertTrue((site / f"fichas/{character}.html").is_file())


if __name__ == "__main__":
    unittest.main()
