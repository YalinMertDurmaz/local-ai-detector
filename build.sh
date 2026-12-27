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

# the page itself
cp app/{index.html,app.js,dil.js,olcum.js,extract.js,engine.js,sw.js,model.json} "$O/"; cp THIRD_PARTY.md "$O/third-party.txt"; cp LICENSE "$O/licence.txt"; [ ! -f assets/preview.png ] || cp assets/preview.png "$O/"
# every file is requested with the version of this build, so that a cached old file never meets a new one
V=$(cat app/*.js app/index.html app/model.json | sha256sum | cut -c1-8); sed -i -E "s#from '\./([a-z]+)\.js'#from './\1.js?v=$V'#g; s#fetch\('model\.json'\)#fetch('model.json?v=$V')#; s#'lib/(worker|worker-gpu)\.js'#'lib/\1.js?v=$V'#g" "$O/app.js" "$O/olcum.js"; sed -i "s#src=\"app\.js\"#src=\"app.js?v=$V\"#" "$O/index.html"

if [ -d app/model ]; then rm -rf "$O/model"; cp -r app/model "$O/model"; fi
touch "$O/.nojekyll"; du -sh "$O"
