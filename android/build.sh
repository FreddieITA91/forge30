#!/usr/bin/env bash
# Costruisce l'APK con i soli strumenti dell'SDK Android, senza Gradle.
# Uso: ANDROID_HOME=… VERSION=1.0.0 CODE=1 KEYSTORE=… KEYPASS=… android/build.sh uscita.apk   (DEBUG=1 per la versione di prova)
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=$(realpath -m "${1:-forge30.apk}"); T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); L=$(ls -d "$ANDROID_HOME"/platforms/android-* | sort -V | tail -1)/android.jar
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
mkdir -p "$W"/{assets/www,gen,cls,dex}
cp -r index.html manifest.webmanifest engine store ui vision vendor fonts icons img "$W/assets/www/"
"$T/aapt2" compile --dir android/res -o "$W/res.zip"
"$T/aapt2" link -o "$W/app.apk" -I "$L" --manifest android/AndroidManifest.xml -A "$W/assets" --java "$W/gen" --min-sdk-version 26 --target-sdk-version 36 \
  --version-code "${CODE:-1}" --version-name "${VERSION:-0.0.0}" ${DEBUG:+--debug-mode} "$W/res.zip"
javac -nowarn -source 17 -target 17 -classpath "$L" -d "$W/cls" $(find android/src "$W/gen" -name '*.java') 2>&1 | grep -v -e '^Picked up' -e 'bootstrap' -e '^1 warning' || true
"$T/d8" --release --min-api 26 --lib "$L" --output "$W/dex" $(find "$W/cls" -name '*.class') 2>&1 | grep -v '^Picked up' || true
(cd "$W/dex" && zip -q "$W/app.apk" classes.dex)
"$T/zipalign" -f -p 4 "$W/app.apk" "$W/al.apk"
"$T/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --key-pass env:KEYPASS --out "$OUT" "$W/al.apk" 2>&1 | grep -v '^Picked up' || true
rm -f "$OUT.idsig"; "$T/apksigner" verify --min-sdk-version 26 "$OUT" 2>&1 | grep -v '^Picked up' || true
ls -l "$OUT"
