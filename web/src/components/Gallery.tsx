'use client';

import { useState } from 'react';
import type { PropertyImage } from '@/lib/types';

export function Gallery({ images, title }: { images: PropertyImage[]; title: string }) {
  const [i, setI] = useState(0);
  if (images.length === 0) {
    return <div className="flex aspect-video items-center justify-center rounded-xl bg-gray-100 text-sm text-gray-400">No photos yet</div>;
  }
  return (
    <div className="space-y-2">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-gray-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[i].url} alt={`${title} photo ${i + 1}`} className="h-full w-full object-contain" />
        <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
          {i + 1} / {images.length}
        </span>
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((img, n) => (
            <button key={img.id} onClick={() => setI(n)} className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${n === i ? 'border-brand-600' : 'border-transparent'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.thumbUrl} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
