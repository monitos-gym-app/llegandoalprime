// Lectura de texto en fotos (OCR) con Tesseract.js. Se descarga solo la primera vez que lo usas.
async function prepararImagen(archivo) {
  const bmp = await createImageBitmap(archivo);
  const escala = 2000 / Math.max(bmp.width, bmp.height);
  const w = Math.round(bmp.width * escala), h = Math.round(bmp.height * escala);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  // 1) Escala de grises
  const gris = new Float32Array(w * h);
  for (let i = 0, j = 0; j < gris.length; i += 4, j++) gris[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

  // 2) Umbral adaptativo (compara cada punto con el promedio de su vecindario): resiste sombras y fondos de color
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let fila = 0;
    for (let x = 0; x < w; x++) {
      fila += gris[y * w + x];
      integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + fila;
    }
  }
  const r = Math.max(8, Math.round(Math.max(w, h) / 60));
  const oscuro = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const suma = integral[y1 * (w + 1) + x1] - integral[y0 * (w + 1) + x1] - integral[y1 * (w + 1) + x0] + integral[y0 * (w + 1) + x0];
      const media = suma / ((y1 - y0) * (x1 - x0));
      oscuro[y * w + x] = gris[y * w + x] < media - 10 ? 1 : 0;
    }
  }

  // 3) Borra las líneas de la tabla (corridas oscuras muy largas), que confunden al lector
  const limH = w * 0.2, limV = h * 0.2;
  for (let y = 0; y < h; y++) {
    let corrida = 0;
    for (let x = 0; x < w; x++) {
      corrida = oscuro[y * w + x] ? corrida + 1 : 0;
      if (corrida > limH) { oscuro.fill(0, y * w, y * w + w); break; }
    }
  }
  for (let x = 0; x < w; x++) {
    let corrida = 0;
    for (let y = 0; y < h; y++) {
      corrida = oscuro[y * w + x] ? corrida + 1 : 0;
      if (corrida > limV) { for (let yy = 0; yy < h; yy++) oscuro[yy * w + x] = 0; break; }
    }
  }

  for (let i = 0, j = 0; j < oscuro.length; i += 4, j++) {
    const v = oscuro[j] ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export async function leerTexto(archivo, alProgresar) {
  const { createWorker } = await import('tesseract.js');
  alProgresar?.(0.05, 'Preparando la foto…');
  const imagen = await prepararImagen(archivo);
  alProgresar?.(0.1, 'Descargando el lector (solo la primera vez)…');
  const worker = await createWorker('spa', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') alProgresar?.(0.2 + m.progress * 0.8, 'Leyendo la tabla…');
    }
  });
  try {
    const { data } = await worker.recognize(imagen);
    return data.text || '';
  } finally {
    await worker.terminate();
  }
}
