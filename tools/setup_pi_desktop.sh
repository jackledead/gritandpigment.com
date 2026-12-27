#!/usr/bin/env bash
set -e

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN_DIR="$HOME/.gp_pi_scripts"
DESK_DIR="$HOME/Desktop"

mkdir -p "$BIN_DIR" "$DESK_DIR"

# Install websockets if missing
if ! python3 -c "import websockets" 2>/dev/null; then
  echo "Installing python3-websockets..."
  sudo apt-get update && sudo apt-get install -y python3-websockets
fi

# 1. Update script
cat > "$BIN_DIR/pi_update.sh" <<EOF
#!/usr/bin/env bash
cd "$REPO_DIR" || exit 1
echo "=== Updating gritandpigment.com from GitHub ==="
git pull
echo ""
read -p "Done! Press Enter to close..."
EOF

# 2. Host script (runs web server 8080 + relay 8916 together)
cat > "$BIN_DIR/pi_host.sh" <<EOF
#!/usr/bin/env bash
cd "$REPO_DIR" || exit 1
pkill -f "lobby_relay.py" 2>/dev/null || true
pkill -f "http.server 8080" 2>/dev/null || true
sleep 0.4
PI_IP=\$(hostname -I | awk '{print \$1}')
python3 -m http.server 8080 --bind 0.0.0.0 >/tmp/gp_web.log 2>&1 &
echo "=========================================="
echo "  GRIT & PIGMENT SERVER IS LIVE"
echo "  Play on Pi:         http://localhost:8080/games/play/radiopunk-tactics/"
echo "  Windows WS Relay:   ws://\${PI_IP}:8916"
echo "  Pi WS Relay:        ws://localhost:8916"
echo "=========================================="
echo "  Leave this window open while playing."
echo "  Double-click 'GP End Server' to stop."
echo ""
python3 server/lobby_relay.py
EOF

# 3. End script
cat > "$BIN_DIR/pi_stop.sh" <<EOF
#!/usr/bin/env bash
pkill -f "lobby_relay.py" 2>/dev/null || true
pkill -f "http.server 8080" 2>/dev/null || true
echo "=== Server & Relay Stopped ==="
sleep 1.5
EOF

chmod +x "$BIN_DIR"/*.sh

# Create Desktop icons
cat > "$DESK_DIR/GP_Update_Repo.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=GP Update Repo
Comment=Pull latest gritandpigment.com
Exec=/bin/bash $BIN_DIR/pi_update.sh
Icon=system-software-update
Terminal=true
EOF

cat > "$DESK_DIR/GP_Host_Server.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=GP Host Server
Comment=Start Grit & Pigment web + relay server
Exec=/bin/bash $BIN_DIR/pi_host.sh
Icon=$REPO_DIR/assets/ui/gp_logo.png
Terminal=true
EOF

cat > "$DESK_DIR/GP_End_Server.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=GP End Server
Comment=Stop Grit & Pigment web + relay server
Exec=/bin/bash $BIN_DIR/pi_stop.sh
Icon=process-stop
Terminal=true
EOF

chmod +x "$DESK_DIR"/GP_*.desktop
for f in "$DESK_DIR"/GP_*.desktop; do
  gio set "$f" metadata::trusted true 2>/dev/null || true
done

echo ""
echo "DONE! Check your Pi Desktop for:"
echo "  - GP Update Repo"
echo "  - GP Host Server"
echo "  - GP End Server"