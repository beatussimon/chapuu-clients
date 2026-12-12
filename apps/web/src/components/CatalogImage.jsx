import { useState } from 'react';
import { Utensils } from 'lucide-react';
import { BACKEND_URL } from '../api/client';
import { resolveMediaUrl } from '../utils/imageUtils';

function CardPhoto({ original, thumbnail, alt, eager, fallback }) {
  const [failedSource, setFailedSource] = useState(null);
  const source = thumbnail && failedSource !== thumbnail ? thumbnail : original;

  if (!source || failedSource === original) {
    return fallback ?? (
      <span className="grid size-full place-items-center text-neutral-400" aria-hidden="true">
        <Utensils size={24} />
      </span>
    );
  }

  return (
    <img
      key={source}
      src={source}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className="size-full object-cover"
      onError={() => setFailedSource(source)}
    />
  );
}

export default function CatalogImage({ src, thumbnailUrl, alt, eager = false, fallback = undefined }) {
  const original = resolveMediaUrl(src);
  const thumbnail = thumbnailUrl ? new URL(thumbnailUrl, BACKEND_URL).href : null;

  return <CardPhoto key={JSON.stringify([original, thumbnail])} {...{ original, thumbnail, alt, eager, fallback }} />;
}
