#!/usr/bin/env python3
"""Serveur local du configurateur (remplace « python3 -m http.server ») : multithread, gzip à la volée
(mis en cache mémoire par fichier + date de modif), ETag/Last-Modified → 304, en-têtes de cache.
Usage : ./serve.sh [port]   (défaut 8765, écoute sur 127.0.0.1 et ::1 — local uniquement)."""
import gzip, hashlib, os, sys, email.utils
import socket
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GZ_TYPES = ('text/', 'application/javascript', 'application/json', 'image/svg+xml', 'application/xml')
_gz = {}  # chemin -> (mtime, taille, octets gzip)

class H(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'  # keep-alive
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'application/javascript', '.mjs': 'application/javascript',
                      '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm'}
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, *a): pass
    def cache_policy(self, path):
        rel = os.path.relpath(path, ROOT).replace(os.sep, '/')
        if rel.startswith('vendor/'): return 'public, max-age=604800, immutable'      # three.js figé
        if rel.startswith(('assets/', 'data/specs')): return 'public, max-age=3600'  # textures, photos, fiches : revalidées après 1 h
        return 'no-cache'                                                             # HTML/JS/CSS/catalogue : toujours revalidés (304 si inchangés)
    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            idx = os.path.join(path, 'index.html')
            if not os.path.exists(idx): return super().send_head()
            if not self.path.split('?')[0].endswith('/'):
                self.send_response(301); self.send_header('Location', self.path.split('?')[0] + '/'); self.end_headers(); return None
            path = idx
        if not os.path.isfile(path): self.send_error(404, 'Fichier introuvable'); return None
        st = os.stat(path); ctype = self.guess_type(path)
        etag = '"%x-%x"' % (int(st.st_mtime_ns), st.st_size)
        lm = email.utils.formatdate(st.st_mtime, usegmt=True)
        inm = self.headers.get('If-None-Match')
        if inm and etag in [x.strip() for x in inm.split(',')]:
            self.send_response(304); self.send_header('ETag', etag); self.send_header('Cache-Control', self.cache_policy(path)); self.end_headers(); return None
        body = None; enc = None
        if any(ctype.startswith(t) for t in GZ_TYPES) and 'gzip' in (self.headers.get('Accept-Encoding') or '') and st.st_size > 1024:
            c = _gz.get(path)
            if not c or c[0] != st.st_mtime_ns or c[1] != st.st_size:
                with open(path, 'rb') as f: c = (st.st_mtime_ns, st.st_size, gzip.compress(f.read(), 6))
                _gz[path] = c
            body = c[2]; enc = 'gzip'
        self.send_response(200)
        self.send_header('Content-Type', ctype + ('; charset=utf-8' if ctype.startswith('text/') or ctype in ('application/javascript', 'application/json') else ''))
        self.send_header('ETag', etag); self.send_header('Last-Modified', lm); self.send_header('Cache-Control', self.cache_policy(path))
        self.send_header('Vary', 'Accept-Encoding')
        if enc:
            self.send_header('Content-Encoding', enc); self.send_header('Content-Length', str(len(body))); self.end_headers()
            import io; return io.BytesIO(body)
        self.send_header('Content-Length', str(st.st_size)); self.end_headers()
        return open(path, 'rb')

class S(ThreadingHTTPServer):
    daemon_threads = True; allow_reuse_address = True; request_queue_size = 64

class S6(S):
    address_family = socket.AF_INET6

if __name__ == '__main__':
    import threading
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    host = os.environ.get('HOST')  # local uniquement par défaut ; HOST=0.0.0.0 pour exposer volontairement sur le réseau
    servers = [S((host, port), H)] if host else [S(('127.0.0.1', port), H)]
    if not host and socket.has_ipv6:
        try: servers.append(S6(('::1', port), H))
        except OSError: pass  # pas d'IPv6 loopback : IPv4 seul
    print(f'Atelier PC : http://localhost:{port}/  (local uniquement : {", ".join(x.server_address[0] for x in servers)} ; gzip + cache, Ctrl+C pour arrêter)', flush=True)
    for x in servers[1:]: threading.Thread(target=x.serve_forever, daemon=True).start()
    try: servers[0].serve_forever()
    except KeyboardInterrupt: pass
