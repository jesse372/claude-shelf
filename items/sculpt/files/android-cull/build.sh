#!/bin/bash
# Build the Cull Android app (web app + screen held at 85% brightness). Output: review/cull/app/cull.apk (served by the Sculpt site).
set -euo pipefail
cd "$(dirname "$0")"
T="$HOME/.local/share/glasses-remote"   # Java + Gradle caches live on the Back Up drive (shared with Glasses Remote)
[ -d "$T/toolchain" ] || { echo "Back Up drive is not mounted (needed for Java + build cache)."; exit 1; }
export JAVA_HOME="$(echo "$T"/toolchain/jdk-17*/Contents/Home)" ANDROID_HOME="$HOME/Library/Android/sdk" GRADLE_USER_HOME="$T/gradle-home" CULL_BUILD_DIR="$T/build-cull"
./gradlew --console=plain -q assembleDebug "$@"
cp "$CULL_BUILD_DIR/app/outputs/apk/debug/app-debug.apk" ../review/cull/app/cull.apk
echo "Built: review/cull/app/cull.apk ($(du -h ../review/cull/app/cull.apk | cut -f1))"
