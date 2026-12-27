/** A front photo of a product, as listed in the Open Food Facts dataset. */
export type FrontPhoto = {
  /** Such as "front_cs". */
  key: string;
  /** The photo's number within the product. */
  imgid: number | null;
  uploaded: number | null;
};

/**
 * The "images" of a product. In the older layout, front photos and uploads sit
 * side by side, such as "front_cs" and "4". The newer one separates them.
 */
export type ProductImages = {
  selected?: { front?: Record<string, ImageDetails> };
  uploaded?: Record<string, ImageDetails>;
  [key: string]: unknown;
};
type ImageDetails = { imgid?: string | number | null; uploaded_t?: string | number | null };

export function listFrontPhotos(images: ProductImages): FrontPhoto[] {
  const { selected, uploaded = images as Record<string, ImageDetails> } = images;
  const fronts = selected
    ? Object.entries(selected.front ?? {}).map(([language, photo]) => [`front_${language}`, photo] as const)
    : Object.entries(images as Record<string, ImageDetails>).filter(([key]) => key.startsWith("front"));
  return fronts.map(([key, photo]) => {
    const imgid = toNumber(photo.imgid);
    return { key, imgid, uploaded: imgid === null ? null : toNumber(uploaded[imgid]?.uploaded_t) };
  });
}

function toNumber(value: string | number | null | undefined): number | null {
  const number = value === "" ? NaN : Number(value ?? NaN);
  return Number.isInteger(number) ? number : null;
}

const LANGUAGES = ["front_cs", "front_sk"];

/** Prefers the Czech package, then the Slovak one, then the newest photo. Returns the photo's number. */
export function chooseFrontPhoto(photos: FrontPhoto[]): number | null {
  const rank = ({ key }: FrontPhoto) => (LANGUAGES.includes(key) ? LANGUAGES.indexOf(key) : LANGUAGES.length);
  const [best] = photos
    .filter((photo) => photo.imgid !== null)
    .sort((a, b) => rank(a) - rank(b) || (b.uploaded ?? 0) - (a.uploaded ?? 0));
  return best?.imgid ?? null;
}

/** Address in the public photo archive, which Open Food Facts asks to use for bulk downloads. */
export function archiveUrl(code: string, imgid: number): string {
  const folder = code.padStart(13, "0").replace(/^(...)(...)(...)(.*)$/, "$1/$2/$3/$4");
  return `https://openfoodfacts-images.s3.eu-west-3.amazonaws.com/data/${folder}/${imgid}.400.jpg`;
}
