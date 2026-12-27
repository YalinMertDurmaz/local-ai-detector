# npm test: reading files, then the interface with a stand-in model. "bash tests/run.sh real" also runs the real model (a few minutes, about 1 GB of memory).
cd "$(dirname "$0")/.."; S=0; T="extract.test $(ls tests/ui-*.mjs | sed 's|tests/||;s|\.mjs$||' | grep -v -x -e ui-lib -e ui-real)"; [ "$1" = real ] && T="$T ui-real"
for t in $T; do echo "== $t"; node "tests/$t.mjs" || S=1; done; exit $S
