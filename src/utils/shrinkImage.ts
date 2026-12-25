/** Sharp on large screens, while a camera picture is often three times as wide. */
const MAX_SIDE = 2400;
const QUALITY = 0.85;

/** Makes large pictures smaller before they are uploaded. Anything else stays as it is. */
export async function shrinkImage(file: File): Promise<File> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file;
  try {
    const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = MAX_SIDE / Math.max(picture.width, picture.height);
    if (scale >= 1) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const smaller = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, file.type, QUALITY));
    // A browser that cannot write this format answers with a PNG.
    return smaller?.type === file.type && smaller.size < file.size ? new File([smaller], file.name, { type: file.type }) : file;
  } catch (error) {
    console.warn('The picture is uploaded in its original size:', file.name, error);
    return file;
  }
}
