#!/usr/bin/env bash
# STT: transcribe an audio file to text with local Whisper. Prints transcript to stdout.
set -u
export PATH="/usr/local/bin:/opt/homebrew/bin:$HOME/.local/bin:$PATH"
F="${1:-}"; MODEL="${2:-base}"
[ -z "$F" ] && { echo "usage: transcribe.sh <audio-file> [tiny|base|small]"; exit 1; }
[ -f "$F" ] || { echo "no such file: $F" >&2; exit 1; }
TMP="$(mktemp -d)"
whisper "$F" --model "$MODEL" --output_format txt --output_dir "$TMP" --language en >/dev/null 2>&1
if ls "$TMP"/*.txt >/dev/null 2>&1; then
  cat "$TMP"/*.txt
else
  # 12-21: Homebrew's whisper broke (pytorch lost an abseil dylib after an upgrade) and failed silently.
  # Fallback: faster-whisper venv on the Back Up drive, fed raw audio by ffmpeg (its own av decoder is too old).
  FW="/Volumes/Back Up/Mac mini offload/venvs/fw312/bin/python"
  [ -x "$FW" ] || { echo "transcribe: whisper failed and no faster-whisper fallback" >&2; rm -rf "$TMP"; exit 2; }
  "$FW" - "$F" "$MODEL" <<'PY'
import subprocess, sys, numpy as np
from faster_whisper import WhisperModel
f, model = sys.argv[1], sys.argv[2]
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout
segs, _ = WhisperModel(model, device="cpu", compute_type="int8").transcribe(np.frombuffer(raw, np.float32), language="en")
print(" ".join(s.text.strip() for s in segs))
PY
fi
rm -rf "$TMP"
