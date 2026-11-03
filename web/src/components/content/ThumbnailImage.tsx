'use client';

// Client Component: it hides itself when the image fails to load (a moved or
// hotlink-protected thumbnail), uncovering the placeholder art underneath.

import { useState } from 'react';

export function ThumbnailImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    // A plain <img>, not next/image: thumbnails come from any website, and
    // optimizing them would make this server download whatever URL a
    // contributor's link pointed to. no-referrer: the host doesn't learn which
    // Soores page showed its image.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="absolute inset-0 size-full object-cover"
    />
  );
}
