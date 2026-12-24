#!/bin/bash
# Arma el APK con las herramientas de Ubuntu: apt install aapt zipalign apksigner dalvik-exchange libandroid-23-java android-framework-res openjdk-21-jdk
# Uso: android/armar.sh LLAVE.jks SALIDA.apk   (la clave de la llave va en la variable OBRA_CLAVE)
set -euo pipefail
cd "$(dirname "$0")"; LLAVE=$(realpath "$1"); SAL=$(realpath -m "$2"); VER=$(node -p "require('../package.json').version"); IFS=. read -r A B C <<< "$VER"; COD=$((A*10000+B*100+C))
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar; REC=/usr/share/android-framework-res/framework-res.apk; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T"/{gen,cl,stub/android/webkit,assets/app}
cp -r ../publico/. "$T/assets/app/"; rm -f "$T"/assets/app/{sw.js,app.webmanifest,.nojekyll} "$T"/assets/app/captura*
echo 'package android.webkit; public class RenderProcessGoneDetail { }' > "$T/stub/android/webkit/RenderProcessGoneDetail.java" # existe desde Android 8; solo hace falta para compilar
aapt2 compile --dir res -o "$T/res.zip"
aapt2 link -o "$T/base.apk" -I "$REC" --manifest AndroidManifest.xml --java "$T/gen" -A "$T/assets" --min-sdk-version 24 --target-sdk-version 34 --version-code "$COD" --version-name "$VER" "$T/res.zip"
javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -d "$T/cl" $(find java "$T/gen" "$T/stub" -name '*.java')
rm -rf "$T/cl/android"; dalvik-exchange --dex --min-sdk-version=24 --output="$T/classes.dex" "$T/cl"
(cd "$T" && zip -q -X base.apk classes.dex); zipalign -f -p 4 "$T/base.apk" "$T/listo.apk"
apksigner sign --ks "$LLAVE" --ks-pass env:OBRA_CLAVE --min-sdk-version 24 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "$SAL" "$T/listo.apk"
rm -f "$SAL.idsig"; echo "APK $VER ($COD): $SAL, $(stat -c %s "$SAL") bytes"
