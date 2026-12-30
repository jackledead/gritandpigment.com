#!/usr/bin/env python3
"""launch_site.py — Double-clickable Windows launcher for gritandpigment.com on localhost:8080."""
import functools
import http.server
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

HOST = "127.0.0.1"  # Change to "0.0.0.0" if you want phone/Pi access on your LAN
PORT = 8080
URL = f"http://localhost:{PORT}/"

SCRIPT_DIR = Path(__file__).resolve().parent
SITE_ROOT = SCRIPT_DIR if (SCRIPT_DIR / "index.html").exists() else SCRIPT_DIR.parent


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".webp": "image/webp",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".woff2": "font/woff2",
    }

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt: str, *args) -> None:
        msg = fmt % args
        if "com.chrome.devtools.json" in msg:
            return
        print(f"  {msg}")


def port_in_use(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.35)
        return sock.connect_ex((host, port)) == 0


def find_chrome() -> str | None:
    for name in ("chrome", "google-chrome", "chrome.exe"):
        found = shutil.which(name)
        if found:
            return found

    candidates = [
        Path(os.environ.get("PROGRAMFILES", r"C:\Program Files")) / "Google" / "Chrome" / "Application" / "chrome.exe",
        Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)")) / "Google" / "Chrome" / "Application" / "chrome.exe",
        Path(os.environ.get("LOCALAPPDATA", "")) / "Google" / "Chrome" / "Application" / "chrome.exe",
    ]
    for path in candidates:
        if path.is_file():
            return str(path)
    return None


def open_in_chrome(url: str) -> None:
    chrome = find_chrome()
    if chrome:
        try:
            subprocess.Popen([chrome, url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            print(f"[ok] Opened in Chrome: {url}")
            return
        except Exception as err:
            print(f"[warn] Chrome launch failed ({err}); falling back to default browser.")
    webbrowser.open_new_tab(url)
    print(f"[ok] Opened in default browser: {url}")


def main() -> int:
    if not (SITE_ROOT / "index.html").exists():
        print(f"[error] Could not find index.html in {SITE_ROOT}")
        input("Press Enter to close...")
        return 1

    print("=" * 56)
    print(" GRIT & PIGMENT — Local Site Launcher")
    print(f" Root: {SITE_ROOT}")
    print(f" URL:  {URL}")
    print("=" * 56)

    if port_in_use(HOST, PORT):
        print(f"[info] Port {PORT} is already serving. Opening tab without starting a second server.")
        open_in_chrome(URL)
        input("\nPress Enter to close this launcher window...")
        return 0

    handler = functools.partial(NoCacheHandler, directory=str(SITE_ROOT))
    try:
        server = http.server.ThreadingHTTPServer((HOST, PORT), handler)
    except OSError as err:
        print(f"[error] Could not bind {HOST}:{PORT}: {err}")
        input("Press Enter to close...")
        return 1

    def delayed_open() -> None:
        time.sleep(0.45)
        open_in_chrome(URL)

    threading.Thread(target=delayed_open, daemon=True).start()
    print(f"[live] Serving on {URL}  (Close window or press Ctrl+C to stop)")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[stop] Shutting down local server...")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"\n[fatal] {exc}")
        input("Press Enter to close...")
        raise