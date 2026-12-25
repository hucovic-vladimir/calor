/** A front photo of a product, as listed in the Open Food Facts dataset. */
export type FrontPhoto = {
  /** Such as "front_cs". */
  key: string;
  /** The photo's number within the product. */
  imgid: number | null;
  uploaded: number | null;
};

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
