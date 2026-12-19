#!/usr/bin/env bash
# Converts the original XNA content into browser-friendly files under assets/.
# Run from the repository root: bash tools/convert_assets.sh
set -euo pipefail
SRC="Old Zombie Chickens/Game Of Life/Content"
OUT="assets"
mkdir -p "$OUT/img" "$OUT/snd"

# Images used by the game (PNG/JPG copied as-is).
for f in egg chick chicken turkey turkeyboss hut fencevert fencehoriz grass blood eggsplat exp pickup huthit sight fog rain; do
  cp "$SRC/tex/$f.png" "$OUT/img/$f.png"
done
cp "$SRC/tex/crate.jpg" "$OUT/img/crate.jpg"
for f in 0 1 2 3 4 5 6 7 8 9 ammo bomb coop desckinetic descpower desctactics gameover kills kineticupgrade level levelstat life paused powerupgrade pressenter solo speedboost tacticsupgrade underline upgradeavailable zombiechickens; do
  cp "$SRC/text/$f.png" "$OUT/img/t_$f.png"
done

# Sounds: everything to MP3 (AIFF isn't playable in most browsers).
enc() { ffmpeg -loglevel error -y -i "$1" -ac "$3" -b:a "$4" "$OUT/snd/$2.mp3"; }
enc "$SRC/snd/happymenu.wav" happymenu 2 64k
enc "$SRC/snd/ingame.wav" ingame 2 64k
for f in tank squash bang gun2 levelup moving rev thunder rain pickup upgrade siren; do enc "$SRC/snd/$f.wav" "$f" 1 56k; done
for f in bonuspoints kinetic life power speedboost tactics upgrade zombiechickens; do enc "$SRC/snd/voice/$f.wav" "v_$f" 1 48k; done
for f in c0 c2 c3 c4 c5 t0 t1; do enc "$SRC/snd/deaths/$f.aif" "$f" 1 48k; done

# Home-screen icons from the original logo, centred on a dark square.
python3 - "$SRC/tex/logo.png" <<'PY'
import sys
from PIL import Image
logo = Image.open(sys.argv[1]).convert("RGBA")
for name, size in (("icon-192", 192), ("icon-512", 512), ("apple-touch-icon", 180)):
    canvas = Image.new("RGBA", (size, size), (26, 26, 26, 255))
    inner = int(size * 0.8)
    scaled = logo.resize((inner, inner), Image.LANCZOS)
    canvas.paste(scaled, ((size - inner) // 2,) * 2, scaled)
    canvas.convert("RGB").save(f"assets/{name}.png")
    if name == "icon-192":
        for px in (32, 48):
            canvas.resize((px, px), Image.LANCZOS).save(f"assets/favicon-{px}.png")
        canvas.save("favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
PY

# Smaller downloads: sprites that are used for collision masks stay lossless (exact alpha), the rest
# (backgrounds, glows, text art) are lossy WebP. The PNG/JPG sources are removed afterwards.
python3 - <<'PY'
import glob, os
from PIL import Image
LOSSLESS = {"chick", "chicken", "turkey", "turkeyboss", "hut", "egg", "fencevert", "fencehoriz", "blood"}
for f in glob.glob("assets/img/*.png") + glob.glob("assets/img/*.jpg"):
    name = os.path.splitext(os.path.basename(f))[0]
    im = Image.open(f)
    out = f"assets/img/{name}.webp"
    if name in LOSSLESS:
        im.save(out, "WEBP", lossless=True, method=6)
    else:
        im.save(out, "WEBP", quality=88, alpha_quality=100, method=6)
    os.remove(f)
PY
