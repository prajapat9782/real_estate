'use client';

import { useT } from '@/lib/app-data';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import type { PropertyImage } from '@/lib/types';
import { cx, PhotoPlaceholder } from './ui';

export function Gallery({ images, title, seed }: { images: PropertyImage[]; title: string; seed: number }) {
  const t = useT();
  const [i, setI] = useState(0);
  if (images.length === 0) return <PhotoPlaceholder seed={seed} className="aspect-[16/10] w-full rounded-[20px]" />;
  const go = (d: number) => setI((i + d + images.length) % images.length);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative aspect-[16/10] overflow-hidden rounded-[20px] bg-fill">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[i].url} alt={`${title}, photo ${i + 1} of ${images.length}`} className="h-full w-full object-cover" />
        {images.length > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label={t('Previous photo')} className="absolute top-1/2 left-3 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(17,24,39,0.15)]">
              <ChevronLeft size={22} aria-hidden />
            </button>
            <button onClick={() => go(1)} aria-label={t('Next photo')} className="absolute top-1/2 right-3 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(17,24,39,0.15)]">
              <ChevronRight size={22} aria-hidden />
            </button>
            <span className="absolute right-3 bottom-3 rounded-full bg-midnight/75 px-2.5 py-1 text-xs font-semibold text-white">
              {t('{i} / {n} photos', { i: i + 1, n: images.length })}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, n) => (
            <button key={img.id} onClick={() => setI(n)} aria-label={t('Show photo {n}', { n: n + 1 })} aria-current={n === i} className={cx('h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition', n === i ? 'border-teal' : 'border-transparent opacity-80 hover:opacity-100')}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.thumbUrl} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
