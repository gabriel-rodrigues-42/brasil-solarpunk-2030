#!/usr/bin/env bash
set -euo pipefail

GAME_NAME="Brasil Solarpunk 2030"
GAME_URL="https://brasil-solarpunk-2030.gabrielr47.workers.dev"
APP_DIR="$HOME/Applications"
BIN_DIR="$HOME/.local/bin"
DATA_DIR="$HOME/.local/share/brasil-solarpunk-2030"
DESKTOP_DIR="$HOME/.local/share/applications"
APPIMAGE_TARGET="$APP_DIR/Brasil-Solarpunk-2030-x86_64.AppImage"
WRAPPER_BIN="$BIN_DIR/brasil-solarpunk-2030"
ICON_PATH="$DATA_DIR/icon-512.png"
HERO_PATH="$DATA_DIR/hero.jpg"
CAPSULE_PATH="$DATA_DIR/capsule.jpg"

mkdir -p "$APP_DIR" "$BIN_DIR" "$DATA_DIR" "$DESKTOP_DIR"

echo "☀️  Installing $GAME_NAME for SteamOS (Lenovo Legion Go S / Steam Deck)..."

# 1. Fetch official icon & Steam Library artwork
curl -fsSL "$GAME_URL/assets/icon-512.png" -o "$ICON_PATH" || true
curl -fsSL "$GAME_URL/assets/hero-keyart.jpg" -o "$HERO_PATH" || true
curl -fsSL "$GAME_URL/assets/og-card.jpg" -o "$CAPSULE_PATH" || true

# 2. Prefer standalone offline AppImage if present in ~/Downloads or current directory
FOUND_APPIMAGE=""
for candidate in \
  "./Brasil-Solarpunk-2030-x86_64.AppImage" \
  "$HOME/Downloads/Brasil-Solarpunk-2030-x86_64.AppImage" \
  "$APPIMAGE_TARGET"; do
  if [ -f "$candidate" ]; then
    FOUND_APPIMAGE="$candidate"
    break
  fi
done

if [ -n "$FOUND_APPIMAGE" ]; then
  if [ "$FOUND_APPIMAGE" != "$APPIMAGE_TARGET" ]; then
    cp -f "$FOUND_APPIMAGE" "$APPIMAGE_TARGET"
  fi
  chmod +x "$APPIMAGE_TARGET"
  cat > "$WRAPPER_BIN" <<EOF
#!/usr/bin/env bash
exec "$APPIMAGE_TARGET" --fullscreen "\$@"
EOF
  chmod +x "$WRAPPER_BIN"
  echo "✓ Installed standalone offline AppImage: $APPIMAGE_TARGET"
else
  # Configure native SteamOS Gamescope kiosk launcher using installed Chromium/Chrome/Edge/Brave/Firefox
  cat > "$WRAPPER_BIN" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
GAME_URL="https://brasil-solarpunk-2030.gabrielr47.workers.dev"
PROF="$HOME/.local/share/brasil-solarpunk-2030/chromium-profile"
mkdir -p "$PROF"

CHROMIUM_FLAGS=(
  --user-data-dir="$PROF"
  --app="$GAME_URL"
  --start-fullscreen
  --kiosk
  --no-first-run
  --no-default-browser-check
  --autoplay-policy=no-user-gesture-required
  --enable-gamepad-button-axis-events
  --ignore-gpu-blocklist
  --enable-gpu-rasterization
)

for bin in chromium google-chrome-stable google-chrome brave-browser microsoft-edge; do
  if command -v "$bin" >/dev/null 2>&1; then
    exec "$bin" "${CHROMIUM_FLAGS[@]}" "$@"
  fi
done

if command -v flatpak >/dev/null 2>&1; then
  for fp in com.google.Chrome org.chromium.Chromium com.brave.Browser com.microsoft.Edge; do
    if flatpak info "$fp" >/dev/null 2>&1; then
      exec flatpak run --filesystem="$PROF" "$fp" "${CHROMIUM_FLAGS[@]}" "$@"
    fi
  done
  if flatpak info org.mozilla.firefox >/dev/null 2>&1; then
    exec flatpak run org.mozilla.firefox --kiosk "$GAME_URL" "$@"
  fi
fi

if command -v firefox >/dev/null 2>&1; then
  exec firefox --kiosk "$GAME_URL" "$@"
fi

exec xdg-open "$GAME_URL"
EOF
  chmod +x "$WRAPPER_BIN"
  echo "✓ Created SteamOS fullscreen controller launcher: $WRAPPER_BIN"
fi

# 3. Create Desktop Menu shortcut
cat > "$DESKTOP_DIR/brasil-solarpunk-2030.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Brasil Solarpunk 2030
Comment=2-Act Brazilian Solarpunk action-RPG & roguelite
Exec=$WRAPPER_BIN
Icon=$ICON_PATH
Terminal=false
Categories=Game;ActionGame;
StartupWMClass=brasil-solarpunk-2030
EOF
chmod +x "$DESKTOP_DIR/brasil-solarpunk-2030.desktop"

# 4. Register Non-Steam Game shortcut + Grid Cover Art in Steam automatically
if command -v python3 >/dev/null 2>&1; then
  python3 - "$WRAPPER_BIN" "$BIN_DIR" "$ICON_PATH" "$HERO_PATH" "$CAPSULE_PATH" <<'PY'
import glob, os, shutil, struct, sys, zlib

exe_path, start_dir, icon_path, hero_path, capsule_path = sys.argv[1:6]
app_name = "Brasil Solarpunk 2030"
quoted_exe = f'"{exe_path}"'
quoted_dir = f'"{start_dir}"'

# Valve non-Steam shortcut 32-bit AppID formula (for grid artwork filenames)
crc = zlib.crc32((quoted_exe + app_name).encode("utf-8")) & 0xFFFFFFFF
shortcut_appid = crc | 0x80000000
signed_appid = struct.unpack("<i", struct.pack("<I", shortcut_appid))[0]

def encode_entry(idx: int) -> bytes:
    out = bytearray()
    out += b"\x00" + str(idx).encode("utf-8") + b"\x00"
    out += b"\x02appid\x00" + struct.pack("<i", signed_appid)
    for k, v in [
        ("AppName", app_name),
        ("Exe", quoted_exe),
        ("StartDir", quoted_dir),
        ("icon", icon_path),
        ("ShortcutPath", ""),
        ("LaunchOptions", ""),
    ]:
        out += b"\x01" + k.encode("utf-8") + b"\x00" + v.encode("utf-8") + b"\x00"
    for k, v in [
        ("IsHidden", 0),
        ("AllowDesktopConfig", 1),
        ("AllowOverlay", 1),
        ("OpenVR", 0),
        ("Devkit", 0),
        ("LastPlayTime", 0),
    ]:
        out += b"\x02" + k.encode("utf-8") + b"\x00" + struct.pack("<i", v)
    out += b"\x01DevkitGameID\x00\x00"
    out += b"\x00tags\x00\x08\x08"
    return bytes(out)

steam_roots = [
    os.path.expanduser("~/.local/share/Steam/userdata"),
    os.path.expanduser("~/.steam/steam/userdata"),
]
updated = 0
for root in steam_roots:
    if not os.path.isdir(root):
        continue
    for cfg_dir in glob.glob(os.path.join(root, "*", "config")):
        vdf_path = os.path.join(cfg_dir, "shortcuts.vdf")
        grid_dir = os.path.join(cfg_dir, "grid")
        os.makedirs(grid_dir, exist_ok=True)

        # Copy Steam Library artwork (wide capsule, portrait capsule, hero banner, icon)
        if os.path.isfile(capsule_path):
            shutil.copyfile(capsule_path, os.path.join(grid_dir, f"{shortcut_appid}.jpg"))
        if os.path.isfile(hero_path):
            shutil.copyfile(hero_path, os.path.join(grid_dir, f"{shortcut_appid}_hero.jpg"))
            shutil.copyfile(hero_path, os.path.join(grid_dir, f"{shortcut_appid}p.jpg"))
        if os.path.isfile(icon_path):
            shutil.copyfile(icon_path, os.path.join(grid_dir, f"{shortcut_appid}_icon.png"))

        if os.path.isfile(vdf_path):
            raw = open(vdf_path, "rb").read()
            if app_name.encode("utf-8") in raw:
                updated += 1
                continue
            shutil.copyfile(vdf_path, vdf_path + ".bak")
            # Strip trailing \x08\x08 end-of-root markers and append new index
            if raw.endswith(b"\x08\x08"):
                # Count existing top-level numeric entries conservatively
                idx = raw.count(b"\x01AppName\x00") + raw.count(b"\x01appname\x00")
                new_raw = raw[:-2] + encode_entry(idx) + b"\x08\x08"
                open(vdf_path, "wb").write(new_raw)
                updated += 1
        else:
            new_raw = b"\x00shortcuts\x00" + encode_entry(0) + b"\x08\x08"
            open(vdf_path, "wb").write(new_raw)
            updated += 1

if updated:
    print(f"✓ Registered '{app_name}' + cover art in Steam Library (AppID {shortcut_appid})!")
else:
    print("ℹ️  Steam userdata folder not found yet — you can right-click the Desktop shortcut -> 'Add to Steam'.")
PY
fi

echo ""
echo "🎉 Done! If Steam was open, restart Steam (or switch back to Gaming Mode) and launch '$GAME_NAME'!"
