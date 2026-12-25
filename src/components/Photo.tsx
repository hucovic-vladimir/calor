import { useState } from "react";
import { photoUrl } from "../photos.ts";
import { Icon } from "./Icon.tsx";

/** A product photo. Shows a placeholder if there is none, or if it can't load, such as when offline. */
export function Photo({ photo, size }: { photo: string | undefined; size: "small" | "large" }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!photo || failed === photo) {
    return size === "small" ? (
      <span className="photo placeholder">
        <Icon name="food" />
      </span>
    ) : null;
  }
  return (
    // Decorative, because the name is always next to it.
    <img
      className={`photo ${size}`}
      src={photoUrl(photo, size)}
      alt=""
      crossOrigin="anonymous"
      loading={size === "small" ? "lazy" : "eager"}
      decoding="async"
      onError={() => setFailed(photo)}
    />
  );
}
