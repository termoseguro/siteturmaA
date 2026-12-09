const MAX_SIDE = 512;

/** Recorta no centro (quadrado) e reduz para 512px JPEG: upload rápido e foto padronizada no carômetro. */
export async function toSquareJpeg(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const side = Math.min(width, height);
  const out = Math.min(MAX_SIDE, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  canvas.getContext("2d")!.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, out, out);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao converter a imagem"))), "image/jpeg", 0.85),
  );
}
