// Puts the receipt reader's files in public/ocr, so photos are read on the
// phone and nothing is fetched from another site.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'

const out = new URL('../public/ocr/', import.meta.url)
const modules = new URL('../node_modules/', import.meta.url)
mkdirSync(out, { recursive: true })

const core = new URL('tesseract.js-core/', modules)
for (const name of readdirSync(core).filter((f) => f.endsWith('-lstm.wasm.js'))) {
  copyFileSync(new URL(name, core), new URL(name, out))
}
copyFileSync(new URL('tesseract.js/dist/worker.min.js', modules), new URL('worker.min.js', out))
copyFileSync(
  new URL('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', modules),
  new URL('eng.traineddata.gz', out),
)
