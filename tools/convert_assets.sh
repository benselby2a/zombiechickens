#!/usr/bin/env bash
# Converts the original XNA content into browser-friendly files under assets/.
# Run from the repository root: bash tools/convert_assets.sh
set -euo pipefail
SRC="Old Zombie Chickens/Game Of Life/Content"
OUT="assets"
mkdir -p "$OUT/img" "$OUT/snd"

# Images used by the game (PNG/JPG copied as-is).
for f in base turret egg chick chicken turkey hut fencevert fencehoriz grass blood eggsplat exp pickup huthit sight fog rain; do
  cp "$SRC/tex/$f.png" "$OUT/img/$f.png"
done
cp "$SRC/tex/crate.jpg" "$OUT/img/crate.jpg"
for f in 0 1 2 3 4 5 6 7 8 9 ammo bomb coop desckinetic descpower desctactics gameover kills kineticupgrade level levelstat life paused powerupgrade pressenter solo speedboost tacticsupgrade underline upgradeavailable zombiechickens; do
  cp "$SRC/text/$f.png" "$OUT/img/t_$f.png"
done
cp "$SRC/favicon.ico" favicon.ico

# Sounds: everything to MP3 (AIFF isn't playable in most browsers).
enc() { ffmpeg -loglevel error -y -i "$1" -ac "$3" -b:a "$4" "$OUT/snd/$2.mp3"; }
enc "$SRC/snd/happymenu.wav" happymenu 2 128k
enc "$SRC/snd/ingame.wav" ingame 2 128k
for f in tank squash bang gun2 levelup moving rev thunder rain pickup upgrade; do enc "$SRC/snd/$f.wav" "$f" 1 96k; done
for f in bonuspoints kinetic life power speedboost tactics upgrade zombiechickens; do enc "$SRC/snd/voice/$f.wav" "v_$f" 1 96k; done
for f in c0 c2 c3 c4 c5 t0 t1; do enc "$SRC/snd/deaths/$f.aif" "$f" 1 96k; done
