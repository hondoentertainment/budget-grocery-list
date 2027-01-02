const MAX_SIDE = 2400

/** Straighten out phone photos: apply rotation, cap the size, and drop colour. */
async function prepare(file) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(MAX_SIDE / Math.max(image.width, image.height), 2)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const context = canvas.getContext('2d')
  context.filter = 'grayscale(1) contrast(1.25)'
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return canvas
}

/** Read the text in a photo, on this device. The reader is about 7 MB, fetched once. */
export async function readPhoto(file, onProgress) {
  const canvas = await prepare(file)
  const { createWorker, PSM } = await import('tesseract.js')
  const base = new URL(`${import.meta.env.BASE_URL}ocr`, window.location.href).href
  const worker = await createWorker('eng', 1, {
    workerPath: `${base}/worker.min.js`,
    corePath: base,
    langPath: base,
    logger: ({ status, progress }) =>
      onProgress(status === 'recognizing text' ? `Reading ${Math.round(progress * 100)}%` : 'Getting the reader ready'),
  })
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' })
    return (await worker.recognize(canvas)).data.text
  } finally {
    await worker.terminate()
  }
}
