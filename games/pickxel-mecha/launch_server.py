800#!/usr/bin/env python3
"""
MechaPixelScav Server Launcher
Launches a local HTTP server for the game with proper CORS headers for ES6 modules.
Usage: python launch_server.py
"""

import http.server
import socketserver
import os
import webbrowser
import sys
import subprocess
import platform

class CORSRequestHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # Add CORS headers to allow ES6 module imports
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()

def kill_process_on_port(port):
    """Kill any process using the specified port."""
    try:
        if platform.system() == "Windows":
            # Windows: Find and kill process using the port
            result = subprocess.run(
                ['netstat', '-ano', '|', 'findstr', f':{port}'],
                capture_output=True, text=True, shell=True
            )
            if result.stdout:
                lines = result.stdout.strip().split('\n')
                for line in lines:
                    if f':{port}' in line:
                        parts = line.split()
                        if len(parts) >= 5:
                            pid = parts[-1]
                            print(f"Found process {pid} using port {port}")
                            subprocess.run(['taskkill', '/F', '/PID', pid], capture_output=True)
                            print(f"Killed process {pid}")
        else:
            # Unix/Linux/macOS: Find and kill process using the port
            result = subprocess.run(
                ['lsof', '-ti', f':{port}'],
                capture_output=True, text=True
            )
            if result.stdout:
                pids = result.stdout.strip().split('\n')
                for pid in pids:
                    if pid:
                        print(f"Found process {pid} using port {port}")
                        subprocess.run(['kill', '-9', pid], capture_output=True)
                        print(f"Killed process {pid}")
    except Exception as e:
        print(f"Could not kill process on port {port}: {e}")

def main():
    # Change to the directory containing this script
    script_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(script_dir)
    
    PORT = 8005
    
    # Clear any existing process on the port
    print(f"Checking for processes on port {PORT}...")
    kill_process_on_port(PORT)
    print(f"Port {PORT} cleared. Starting server...")
    
    try:
        with socketserver.TCPServer(("", PORT), CORSRequestHandler) as httpd:
            print("MechaPixelScav Server starting...")
            print(f"Serving from: {script_dir}")
            print(f"Local URL: http://localhost:{PORT}")
            print(f"Game URL: http://localhost:{PORT}/index.html")
            print("Press Ctrl+C to stop the server")
            print("-" * 50)
            
            # Try to open the game in the default browser
            try:
                webbrowser.open(f"http://localhost:{PORT}/index.html")
                print("Browser opened automatically")
            except Exception as e:
                print(f"Could not open browser automatically: {e}")
                print("   Please manually open: http://localhost:{PORT}/index.html")
            
            print("\nGame is ready! Enjoy playing MechaPixelScav.")
            print("   (Server will continue running until you press Ctrl+C)")
            print()
            
            # Start the server
            httpd.serve_forever()
            
    except KeyboardInterrupt:
        print("\n🛑 Server stopped by user")
        sys.exit(0)
    except OSError as e:
        if e.errno == 48 or "10048" in str(e):  # Address already in use (Windows: 10048)
            print(f"Port {PORT} is already in use.")
            print("   Try stopping any other servers running on this port")
            print("   Or modify the PORT variable in this script to use a different port")
        else:
            print(f"Error starting server: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"❌ Unexpected error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()