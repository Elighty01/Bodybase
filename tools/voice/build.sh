#!/bin/bash
# Makes public/vendor/voice.wasm: the Opus voice codec for calls that go through the class server. Needs emscripten and git.
set -e; cd "$(dirname "$0")"; OUT="$PWD/../../public/vendor/voice.wasm"; T=$(mktemp -d); git clone -q --depth 1 -b v1.5.2 https://github.com/xiph/opus.git "$T/opus"; cp voice.c "$T/"; cd "$T/opus"
S=$(python3 - <<'PY'
import re
def L(f,*names):
    t=open(f).read().replace('\\\n',' '); return [x for n in names for m in re.finditer(r'^'+n+r'\s*\+?=\s*(.*)$',t,re.M) for x in m.group(1).split()]
print(' '.join(L('celt_sources.mk','CELT_SOURCES')+L('silk_sources.mk','SILK_SOURCES','SILK_SOURCES_FLOAT')+L('opus_sources.mk','OPUS_SOURCES','OPUS_SOURCES_FLOAT')))
PY
)
emcc -Os -flto -DOPUS_BUILD -DVAR_ARRAYS -DHAVE_LRINT -DHAVE_LRINTF -DNDEBUG -DPACKAGE_VERSION='"1.5.2"' -Iinclude -Icelt -Isilk -Isilk/float $S ../voice.c -s STANDALONE_WASM=1 --no-entry -s FILESYSTEM=0 -s INITIAL_MEMORY=2097152 -s TOTAL_STACK=262144 -s ALLOW_MEMORY_GROWTH=1 -s EXPORTED_FUNCTIONS='["_malloc","_free"]' -o "$OUT"; ls -l "$OUT"
