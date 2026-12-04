#!/bin/bash
# Télécharge les graphiques FPS publiés par TechPowerUp (tests de cartes graphiques, W1zzard) pour les jeux retenus.
# Les valeurs sont ensuite transcrites par OCR (tools/fps/ocr_charts.py) puis vérifiées à l'œil.
cd "$(dirname "$0")/charts"
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"
for R in sapphire-radeon-rx-9060-xt-nitro-oc asus-radeon-rx-9070-xt-tuf-oc; do
 for g in cyberpunk-2077 counter-strike-2 elden-ring hogwarts-legacy baldurs-gate-3 monster-hunter-wilds; do
  for r in 1920-1080 2560-1440 3840-2160; do
   [ -s "$R--$g-$r.png" ] || curl -sL -A "$UA" -o "$R--$g-$r.png" "https://www.techpowerup.com/review/$R/images/$g-$r.png"; sleep 0.5
  done; done; done
ls | wc -l
