# Builds the page from app/ into docs/ (or the folder given). The model parts in <folder>/model stay in place unless app/model exists.
set -e; cd "$(dirname "$0")"; O=${1:-docs}; N=node_modules; F=$N/@fontsource-variable
mkdir -p "$O"; find "$O" -mindepth 1 -maxdepth 1 ! -name model -exec rm -rf {} +; mkdir -p "$O/lib/licences"

# the worker, once for the processor and once for the graphics card
npx esbuild app/worker.src.js --bundle --format=esm --minify --define:GPU=false --outfile="$O/lib/worker.js" --log-level=error
npx esbuild app/worker.src.js --bundle --format=esm --minify --define:GPU=true --alias:onnxruntime-web/wasm=onnxruntime-web/jspi --outfile="$O/lib/worker-gpu.js" --log-level=error

# libraries and fonts
cp $N/onnxruntime-web/dist/ort-wasm-simd-threaded.{wasm,mjs} $N/onnxruntime-web/dist/ort-wasm-simd-threaded.jspi.{wasm,mjs} "$O/lib/"
cp $N/pdfjs-dist/legacy/build/pdf.min.mjs $N/pdfjs-dist/legacy/build/pdf.worker.min.mjs $N/mammoth/mammoth.browser.min.js "$O/lib/"
cp -r $N/pdfjs-dist/cmaps $N/pdfjs-dist/standard_fonts "$O/lib/"
for x in "literata lit" "hanken-grotesk han"; do set -- $x; cp $F/$1/files/$1-latin-wght-normal.woff2 "$O/lib/$2.woff2"; cp $F/$1/files/$1-latin-ext-wght-normal.woff2 "$O/lib/$2-ext.woff2"; done
for p in onnxruntime-web @huggingface/tokenizers pdfjs-dist mammoth @fontsource-variable/literata @fontsource-variable/hanken-grotesk; do f=$(ls $N/$p/LICENSE* 2>/dev/null | head -1); [ -z "$f" ] || cp "$f" "$O/lib/licences/$(basename $p).txt"; done

# Mammoth contains other libraries, whose licence texts are collected in one file
for p in @xmldom/xmldom base64-js dingbat-to-unicode isarray jszip lie immediate pako readable-stream core-util-is inherits process-nextick-args safe-buffer string_decoder util-deprecate setimmediate lop option underscore xmlbuilder; do
  f=$(ls $N/$p/LICENSE* $N/$p/license* 2>/dev/null | head -1); printf '=== %s %s (%s)\n\n' "$p" "$(node -p "require('./$N/$p/package.json').version")" "$(node -p "require('./$N/$p/package.json').license")"; [ -z "$f" ] || cat "$f"; echo
done > "$O/lib/licences/mammoth-libraries.txt"
printf '=== buffer (MIT), Copyright (c) Feross Aboukhadijeh, and other contributors\n\n=== ieee754 (BSD-3-Clause), Copyright (c) 2008, Fair Oaks Labs, Inc.\n' >> "$O/lib/licences/mammoth-libraries.txt"

# the page itself
cp app/{index.html,app.js,dil.js,olcum.js,extract.js,engine.js,sw.js,model.json} "$O/"; cp THIRD_PARTY.md "$O/third-party.txt"; cp LICENSE "$O/licence.txt"; [ ! -f assets/preview.png ] || cp assets/preview.png "$O/"
# every file is requested with the version of this build, so that a cached old file never meets a new one
node version.mjs "$O"

if [ -d app/model ]; then rm -rf "$O/model"; cp -r app/model "$O/model"; fi
touch "$O/.nojekyll"; du -sh "$O"
