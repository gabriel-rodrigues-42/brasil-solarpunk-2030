#!/usr/bin/env bash
set -euo pipefail

GAME_NAME="Brasil Solarpunk 2030"
GAME_URL="https://brasil-solarpunk-2030.gabrielr47.workers.dev"
RELEASE_APPIMAGE_URL="https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/latest/download/Brasil-Solarpunk-2030-x86_64.AppImage"
APP_DIR="$HOME/Applications"
BIN_DIR="$HOME/.local/bin"
DATA_DIR="$HOME/.local/share/brasil-solarpunk-2030"
DESKTOP_DIR="$HOME/.local/share/applications"
APPIMAGE_TARGET="$APP_DIR/Brasil-Solarpunk-2030-x86_64.AppImage"
WRAPPER_BIN="$BIN_DIR/brasil-solarpunk-2030"
ICON_PATH="$DATA_DIR/icon-512.png"
HERO_PATH="$DATA_DIR/steamos-library-hero.jpg"
PORTRAIT_CAPSULE_PATH="$DATA_DIR/steamos-capsule-vertical.jpg"
WIDE_CAPSULE_PATH="$DATA_DIR/banner-readme-hero.jpg"

mkdir -p "$APP_DIR" "$BIN_DIR" "$DATA_DIR" "$DESKTOP_DIR"

echo "☀️  Installing $GAME_NAME for SteamOS (Lenovo Legion Go S / Steam Deck)..."

# 1. Fetch official icon & custom Steam Library artwork (600x900 cover, 1920x620 hero, 16:9 wide capsule)
curl -fsSL "$GAME_URL/assets/icon-512.png" -o "$ICON_PATH" || true
curl -fsSL "$GAME_URL/assets/posters/steamos-library-hero.jpg" -o "$HERO_PATH" || true
curl -fsSL "$GAME_URL/assets/posters/steamos-capsule-vertical.jpg" -o "$PORTRAIT_CAPSULE_PATH" || true
curl -fsSL "$GAME_URL/assets/posters/banner-readme-hero.jpg" -o "$WIDE_CAPSULE_PATH" || true

# 2. Download the latest official standalone offline AppImage from GitHub Releases (always updates existing installs).
#    Falls back to a local AppImage only if the download fails (offline) or USE_LOCAL_APPIMAGE=1 is set.
FOUND_APPIMAGE=""
if [ "${USE_LOCAL_APPIMAGE:-0}" != "1" ]; then
  echo "⬇️  Downloading latest standalone offline AppImage..."
  if curl -fL --progress-bar "$RELEASE_APPIMAGE_URL" -o "${APPIMAGE_TARGET}.part"; then
    mv -f "${APPIMAGE_TARGET}.part" "$APPIMAGE_TARGET"
    FOUND_APPIMAGE="$APPIMAGE_TARGET"
  else
    rm -f "${APPIMAGE_TARGET}.part"
    echo "⚠️  AppImage download failed — checking for a local copy..."
  fi
fi

if [ -z "$FOUND_APPIMAGE" ]; then
  for candidate in \
    "./Brasil-Solarpunk-2030-x86_64.AppImage" \
    "$HOME/Downloads/Brasil-Solarpunk-2030-x86_64.AppImage" \
    "$APPIMAGE_TARGET"; do
    if [ -f "$candidate" ]; then
      FOUND_APPIMAGE="$candidate"
      echo "ℹ️  Using local AppImage: $FOUND_APPIMAGE"
      break
    fi
  done
fi

if [ -z "$FOUND_APPIMAGE" ]; then
  echo "⚠️  AppImage unavailable — falling back to SteamOS fullscreen browser launcher."
fi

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
  # Fallback native SteamOS Gamescope kiosk launcher using installed Chromium/Chrome/Edge/Brave/Firefox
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

# 4. Register Non-Steam Game shortcut + Official Steam Library Grid Artwork automatically
if command -v python3 >/dev/null 2>&1; then
  python3 - "$WRAPPER_BIN" "$BIN_DIR" "$ICON_PATH" "$HERO_PATH" "$PORTRAIT_CAPSULE_PATH" "$WIDE_CAPSULE_PATH" <<'PY'
import glob, os, shutil, struct, sys, zlib

exe_path, start_dir, icon_path, hero_path, portrait_path, wide_path = sys.argv[1:7]
app_name = "Brasil Solarpunk 2030"
quoted_exe = f'"{exe_path}"'
quoted_dir = f'"{start_dir}"'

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
        ("AllowDesktopConfig", 0),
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

        # Official Steam Library Grid artwork:
        # <appid>p.jpg = 600x900 vertical cover, <appid>_hero.jpg = 1920x620 hero banner, <appid>.jpg = wide capsule
        if os.path.isfile(wide_path):
            shutil.copyfile(wide_path, os.path.join(grid_dir, f"{shortcut_appid}.jpg"))
        if os.path.isfile(portrait_path):
            shutil.copyfile(portrait_path, os.path.join(grid_dir, f"{shortcut_appid}p.jpg"))
        if os.path.isfile(hero_path):
            shutil.copyfile(hero_path, os.path.join(grid_dir, f"{shortcut_appid}_hero.jpg"))
        if os.path.isfile(icon_path):
            shutil.copyfile(icon_path, os.path.join(grid_dir, f"{shortcut_appid}_icon.png"))

        if os.path.isfile(vdf_path):
            raw = open(vdf_path, "rb").read()
            name_pos = raw.find(app_name.encode("utf-8"))
            if name_pos != -1:
                # Patch existing shortcut entry so SteamOS uses native Gamepad input instead of Desktop Mouse/KB
                end_pos = raw.find(b"\x08\x08", name_pos)
                if end_pos != -1:
                    old_flag = b"\x02AllowDesktopConfig\x00" + struct.pack("<i", 1)
                    new_flag = b"\x02AllowDesktopConfig\x00" + struct.pack("<i", 0)
                    segment = raw[name_pos:end_pos]
                    if old_flag in segment:
                        shutil.copyfile(vdf_path, vdf_path + ".bak")
                        patched = raw[:name_pos] + segment.replace(old_flag, new_flag, 1) + raw[end_pos:]
                        open(vdf_path, "wb").write(patched)
                updated += 1
                continue
            shutil.copyfile(vdf_path, vdf_path + ".bak")
            if raw.endswith(b"\x08\x08"):
                idx = raw.count(b"\x01AppName\x00") + raw.count(b"\x01appname\x00")
                new_raw = raw[:-2] + encode_entry(idx) + b"\x08\x08"
                open(vdf_path, "wb").write(new_raw)
                updated += 1
        else:
            new_raw = b"\x00shortcuts\x00" + encode_entry(0) + b"\x08\x08"
            open(vdf_path, "wb").write(new_raw)
            updated += 1

if updated:
    print(f"✓ Registered '{app_name}' + official Steam cover art in Steam Library (AppID {shortcut_appid})!")
else:
    print("ℹ️  Steam userdata folder not found yet — you can right-click the Desktop shortcut -> 'Add to Steam'.")
PY
fi

echo ""
echo "🎉 Done! Return to Steam Gaming Mode and launch '$GAME_NAME'!"
echo "🎮 SteamOS Controller Tip: Before pressing Play in Steam, open the Controller icon -> Current Button Layout -> select 'Gamepad with Joystick Trackpad' so A=Dash, X/Y/B=Skills, LB=Heal, View=Map, Start=Pause!"
