/**
 * Where the product photos are hosted. Also listed in the content security
 * policy in public/staticwebapp.config.json, which blocks every other address.
 */
export const PHOTOS_URL = "https://calorphotos.blob.core.windows.net/photos";

/** "small" is a 144 px square for lists. "large" is up to 400 px and keeps its shape. */
export const photoUrl = (photo: string, size: "small" | "large"): string => `${PHOTOS_URL}/${size}/${photo}.webp`;
