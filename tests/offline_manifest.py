"""Identifica e amarra os recursos offline à mesma geração do pacote."""

from ast import literal_eval
from hashlib import sha256
import json
import re


def stamp_offline_worker(site, source, public_files=()):
    worker = source.read_text(encoding="utf-8")
    marker = "const manifest = null;"
    if worker.count(marker) != 1:
        raise ValueError("Marcador do manifesto offline não encontrado.")
    paths = literal_eval(re.search(r"const paths = (\[.*?\]);", worker, re.S).group(1))
    # Inclua também as superfícies públicas que compartilham configuração e módulos.
    paths = dict.fromkeys([*paths, *(name for name in public_files if name not in (".nojekyll", source.name))])
    if "observatorio/index.html" in paths:
        paths["observatorio/"] = None
    hashes = {path: sha256((site / (path + "index.html" if not path or path.endswith("/") else path)).read_bytes()).hexdigest()
              for path in paths}
    identity = json.dumps(hashes, sort_keys=True, separators=(",", ":"))
    manifest = {"id": sha256((worker + identity).encode()).hexdigest()[:16], "hashes": hashes}
    (site / "eblis-offline-worker.js").write_text(
        worker.replace(marker, "const manifest = " + json.dumps(manifest, separators=(",", ":")) + ";"),
        encoding="utf-8",
    )
