from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from site_publico import PLAYERS, ROOT, prepare_local_preview, prepare_release


class SitePublicoTest(unittest.TestCase):
    def test_release_modes_preserve_sync_and_explicitly_toggle_observatory_and_communications(self):
        with TemporaryDirectory() as directory:
            generations = set()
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
                    manifest = json.loads(next(line for line in worker.splitlines()
                                               if line.startswith("const manifest = "))[len("const manifest = "):-1])
                    self.assertNotIn(manifest["id"], generations)
                    generations.add(manifest["id"])
                    mode_config = site / "observatorio/camara/config.js"
                    self.assertEqual(manifest["hashes"]["observatorio/camara/config.js"], sha256(mode_config.read_bytes()).hexdigest())
                    self.assertIn("observatorio/", manifest["hashes"])
                    for character in ("luccis", "becky", "nacht", "zayn"):
                        self.assertEqual(f"{character}: true" in config, mode != "fichas")
                    for path in ("fichas/luccis.html", "assets/art/luccis-astrum.webp", "js/luccis-abilities.js",
                                 "fichas/becky.html", "assets/art/becky-vigilia.webp", "css/becky.css",
                                 "js/becky-page.js", "js/becky-online.js", "js/becky-offline.js", "js/becky-rules.js",
                                 "js/becky-cloud-config.js", "fichas/nacht.html", "css/nacht.css", "js/nacht-online.js",
                                 "js/nacht-offline.js", "js/nacht-page.js", "js/nacht-rules.js", "js/nacht-class.js",
                                 "js/nacht-texts.js", "js/nacht-cloud-config.js", "fichas/zayn.html", "css/zayn.css",
                                 "js/zayn-catalog.js", "js/zayn-card-art.js", "js/zayn-engraving.js", "js/zayn-cloud-config.js"):
                        self.assertTrue((site / path).is_file())
                        self.assertIn(path, manifest["hashes"])
                    self.assertNotIn("becky-carta.webp", worker)
                    self.assertFalse((site / "assets/art/becky-carta.webp").exists())
                    self.assertFalse((site / "assets/art/nacht-meia-noite.webp").exists())
                    self.assertFalse((site / "fichas/nacht-worker.js").exists())
                    for character in PLAYERS:
                        path = Path(f"js/{character}-cloud-config.js")
                        published = (site / path).read_text()
                        self.assertNotIn(f"{character}CloudConfig = null", published)
                        self.assertEqual("communications: true" in published, mode == "comunicacoes")
                        self.assertIn(f"sheetUrl: './fichas/{character}.html'", roster)
                        self.assertTrue((site / f"fichas/{character}.html").is_file())

    def test_local_preview_leaves_all_remote_services_disabled(self):
        with TemporaryDirectory() as directory:
            site = Path(directory) / "site"
            prepare_local_preview(site)
            for character in PLAYERS:
                config = (site / "js" / f"{character}-cloud-config.js").read_text()
                self.assertIn(f"{character}CloudConfig = null", config)
            self.assertIn("observerConfig = null", (site / "observatorio/camara/config.js").read_text())



if __name__ == "__main__":
    unittest.main()
