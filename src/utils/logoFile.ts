// Логотип із будь-якої картинки: SVG лишається як є, фото зменшується просто в
// браузері. Сервер приймає лише маленькі файли, а фото з телефона важить мегабайти.

export const LOGO_ACCEPT = ".svg,.png,.jpg,.jpeg,.webp,image/svg+xml,image/png,image/jpeg,image/webp";
export const LOGO_HINT = "Підійде SVG або фото, краще квадратне: розмір зменшимо самі.";

/** Повідомлення для людини: показуємо як є. */
export class LogoError extends Error {}

const SIDES = [192, 128, 96, 64];

const readDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new LogoError("Не вдалося прочитати файл"));
    reader.readAsDataURL(file);
  });

const openImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new LogoError("Це не схоже на картинку. Підійде SVG, PNG, JPG або WEBP."));
    image.src = src;
  });

function draw(image: HTMLImageElement, side: number, type: "image/png" | "image/jpeg") {
  const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new LogoError("Не вдалося обробити картинку");
  if (type === "image/jpeg") {
    // JPEG не знає прозорості: без цього прозоре тло стало б чорним.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(type, 0.86);
}

/** Повертає data URL не більший за maxBytes. */
export async function readLogo(file: File, maxBytes: number): Promise<string> {
  const source = await readDataUrl(file);
  if (file.type === "image/svg+xml") {
    if (file.size > maxBytes) throw new LogoError(`SVG завеликий (до ${Math.round(maxBytes / 1024)} КБ). Спробуйте PNG або фото.`);
    return source;
  }
  const image = await openImage(source);
  const maxLength = (maxBytes * 4) / 3;
  // PNG чіткіший і зберігає прозорість; фото в ньому заважке, тоді JPEG.
  for (const type of ["image/png", "image/jpeg"] as const) {
    for (const side of type === "image/png" ? SIDES.slice(0, 2) : SIDES) {
      const small = draw(image, side, type);
      if (small.length <= maxLength) return small;
    }
  }
  throw new LogoError("Не вдалося зменшити картинку. Спробуйте іншу.");
}

export const logoErrorText = (error: unknown) => (error instanceof LogoError ? error.message : "Не вдалося обробити картинку");
