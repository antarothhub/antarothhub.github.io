"""Pacote local de Becky, com autenticação remota desligada para todas as fichas."""
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from tempfile import TemporaryDirectory

from site_publico import PLAYERS, prepare_release

def prepare_becky_preview(site):
    prepare_release(site, "fichas")
    for name in (*PLAYERS, "luccis"):
        declaration = "export const eblisOfficialConfig = null;\n" if name == "eblis" else ""
        (site / f"js/{name}-cloud-config.js").write_text(
            declaration + f"export const {name}CloudConfig = null;\n", encoding="utf-8")
    worker = site / "eblis-offline-worker.js"
    source = worker.read_text(encoding="utf-8")
    worker.write_text(source.replace("const cacheName = prefix +", "const cacheName = prefix + ':becky-local' +"),
                      encoding="utf-8")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8783)
    options = parser.parse_args()
    with TemporaryDirectory(prefix="antaroth-becky-") as folder:
        site = Path(folder) / "site"
        prepare_becky_preview(site)
        handler = partial(SimpleHTTPRequestHandler, directory=site)
        with ThreadingHTTPServer(("127.0.0.1", options.port), handler) as server:
            print(f"http://127.0.0.1:{options.port}/fichas/becky.html", flush=True)
            server.serve_forever()
