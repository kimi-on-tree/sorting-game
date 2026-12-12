"""Local dev server for the game.

Same as `python -m http.server`, but tells the browser NOT to cache files.
Without this, after editing a .js file the browser may mix a new module with an
old cached one (e.g. new game.js + old config.js) and the game breaks in odd ways.

Usage (from anywhere):
    python serve.py          -> http://localhost:8000
    python serve.py 8080     -> http://localhost:8080
"""

import functools
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    # Windows sometimes maps .js to text/plain via the registry, which breaks ES modules.
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler) as server:
        print(f"Serving {ROOT}")
        print(f"Open http://localhost:{PORT}  (Ctrl+C to stop)")
        server.serve_forever()
