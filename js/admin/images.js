// Prototype photo adapter. Django will replace data URLs with uploaded media URLs.
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_STORED_PHOTO_LENGTH = 1_400_000;
export function validatePhotoFile(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a JPG, PNG or WebP image.");
  if (file.size <= 0 || file.size > MAX_PHOTO_BYTES)
    throw new Error("Choose an image smaller than 5 MB.");
}
export function validPhotoData(value) {
  return (
    typeof value === "string" &&
    value.length <= MAX_STORED_PHOTO_LENGTH &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}
export async function readProductPhoto(file) {
  validatePhotoFile(file);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () =>
        reject(
          new Error(
            "This image could not be opened. Try another JPG, PNG or WebP file.",
          ),
        );
      image.src = url;
    });
    const scale = Math.min(
      1,
      1200 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error("Image processing is unavailable in this browser.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.82);
    if (!validPhotoData(data))
      throw new Error("This photo is too large to store. Try a smaller image.");
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
