import http.server
import mimetypes
import os
import shutil
import signal
import socketserver
import sys
import threading
import urllib.parse
import webbrowser

DIRECTORY = os.path.dirname(os.path.abspath(__file__))
REAL_DIRECTORY = os.path.realpath(DIRECTORY)

# Ensure proper mime types
mimetypes.add_type('image/svg+xml', '.svg')
mimetypes.add_type('image/png', '.png')
mimetypes.add_type('image/jpeg', '.jpg')
mimetypes.add_type('image/jpeg', '.jpeg')
mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('text/css', '.css')
mimetypes.add_type('application/json', '.json')
mimetypes.add_type('font/woff2', '.woff2')

# Server/config files that do not need to be served as web assets
HIDDEN_FILES = {
    'server.py',
    'app.py',
    'index.js',
    'package.json',
    'package-lock.json',
    'requirements.txt',
    'start.bat',
}


def get_port(default=8000):
    """Resolve listening port from CLI args or environment variables (Pterodactyl SERVER_PORT/PORT)."""
    for i, arg in enumerate(sys.argv[1:], start=1):
        if arg.startswith('--port='):
            value = arg.split('=', 1)[1]
            if value.isdigit():
                return int(value)
        elif arg == '--port' and i + 1 < len(sys.argv):
            value = sys.argv[i + 1]
            if value.isdigit():
                return int(value)

    for env_name in ('SERVER_PORT', 'PORT', 'APP_PORT'):
        val = os.environ.get(env_name, '').strip()
        if val.isdigit():
            return int(val)

    return default


def is_headless_env():
    """Detect Pterodactyl / Docker / headless Linux environments."""
    if '--no-browser' in sys.argv:
        return True
    if any(os.environ.get(k) for k in ('SERVER_PORT', 'PORT', 'PTERODACTYL', 'P_SERVER_UUID', 'CI')):
        return True
    if os.path.exists('/.dockerenv'):
        return True
    if sys.platform not in ('win32', 'darwin') and not os.environ.get('DISPLAY'):
        return True
    return False


def safe_join(base_dir, *paths):
    """Safely join paths ensuring the result stays within base_dir."""
    joined = os.path.join(base_dir, *[p.lstrip('/\\') for p in paths])
    real_base = os.path.realpath(base_dir)
    real_target = os.path.realpath(joined)
    if real_target == real_base or real_target.startswith(real_base + os.sep):
        return real_target
    return None


class ThreadingServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


class CustomHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self):
        # Enable CORS and disable aggressive caching
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Cache-Control', 'no-cache, must-revalidate')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def _serve_file(self, target_path, default_mime='application/octet-stream'):
        mime_type, _ = mimetypes.guess_type(target_path)
        self.send_response(200)
        self.send_header('Content-Type', mime_type or default_mime)
        self.send_header('Content-Length', str(os.path.getsize(target_path)))
        self.end_headers()
        with open(target_path, 'rb') as f:
            shutil.copyfileobj(f, self.wfile)

    def do_GET(self):
        raw_path = urllib.parse.urlsplit(self.path).path
        decoded_path = urllib.parse.unquote(raw_path)

        # Hide internal server/config files
        rel_clean = decoded_path.lstrip('/')
        if rel_clean in HIDDEN_FILES:
            self.send_error(404, 'Not found')
            return

        # Route /photos/... to photos folder or KARTU OSIS folder
        if decoded_path.startswith('/photos/'):
            subpath = decoded_path[len('/photos/'):]
            target_path = safe_join(os.path.join(DIRECTORY, 'photos'), subpath)
            if not target_path or not os.path.isfile(target_path):
                target_path = safe_join(
                    os.path.join(DIRECTORY, 'KARTU OSIS KELAS X THN 2026-2027'),
                    subpath,
                )
            if target_path and os.path.isfile(target_path):
                self._serve_file(target_path, 'image/jpeg')
                return
            self.send_error(404, f'Photo not found: {subpath}')
            return

        # Route /dataqr/... directly to dataqr folder
        if decoded_path.startswith('/dataqr/'):
            subpath = decoded_path[len('/dataqr/'):]
            target_path = safe_join(os.path.join(DIRECTORY, 'dataqr'), subpath)
            if target_path and os.path.isfile(target_path):
                self._serve_file(target_path, 'image/png')
                return
            self.send_error(404, f'QR code not found: {subpath}')
            return

        return super().do_GET()


def run_server():
    if hasattr(sys.stdout, 'reconfigure'):
        try:
            sys.stdout.reconfigure(line_buffering=True)
        except Exception:
            pass

    os.chdir(DIRECTORY)
    host = os.environ.get('HOST', '0.0.0.0').strip() or '0.0.0.0'
    port = get_port(8000)

    with ThreadingServer((host, port), CustomHandler) as httpd:
        display_host = 'localhost' if host == '0.0.0.0' else host
        url = f'http://{display_host}:{port}'
        print('=' * 60, flush=True)
        print('  SMKN CIPATUJAH - ID CARD STUDIO SERVER (Python)', flush=True)
        print(f'  Listening on : http://{host}:{port}', flush=True)
        print(f'  Local URL    : {url}', flush=True)
        print('  Tekan Ctrl+C untuk menghentikan server.', flush=True)
        print('=' * 60, flush=True)

        def handle_shutdown(signum, _frame):
            print(f'\nMenerima sinyal berhenti ({signum}), menutup server...', flush=True)
            threading.Thread(target=httpd.shutdown, daemon=True).start()

        for sig_name in ('SIGTERM', 'SIGINT'):
            sig = getattr(signal, sig_name, None)
            if sig is not None:
                try:
                    signal.signal(sig, handle_shutdown)
                except Exception:
                    pass

        if not is_headless_env():
            try:
                webbrowser.open(url)
            except Exception:
                pass

        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print('\nServer dihentikan.', flush=True)


if __name__ == '__main__':
    run_server()
