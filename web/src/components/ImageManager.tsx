'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import type { PropertyImage } from '@/lib/types';

const MAX = 15;

/** Shrinks big phone photos in the browser before upload (server converts to webp anyway). */
async function downscale(file: File, maxSide = 2000): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 2_000_000) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise((res) => canvas.toBlob((b) => res(b ?? file), 'image/jpeg', 0.85));
  } catch {
    return file;
  }
}

export function ImageManager({ propertyId, initial }: { propertyId: string; initial: PropertyImage[] }) {
  const [images, setImages] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setError('');
    if (images.length + files.length > MAX) return setError(`You can add up to ${MAX} photos`);
    setBusy(true);
    try {
      const form = new FormData();
      for (const f of Array.from(files).slice(0, 10)) form.append('images', await downscale(f), f.name.replace(/\.\w+$/, '.jpg'));
      setImages(await api<PropertyImage[]>(`/properties/${propertyId}/images`, { method: 'POST', body: form }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    await api(`/properties/${propertyId}/images/${id}`, { method: 'DELETE' });
    setImages(images.filter((i) => i.id !== id));
  };

  const makeCover = async (id: string) => {
    const order = [id, ...images.filter((i) => i.id !== id).map((i) => i.id)];
    setImages(await api<PropertyImage[]>(`/properties/${propertyId}/images/order`, { method: 'PATCH', body: { imageIds: order } }));
  };

  return (
    <section className="card space-y-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Photos ({images.length}/{MAX})</h2>
        <label className={`btn-primary cursor-pointer ${busy ? 'opacity-50' : ''}`}>
          {busy ? 'Uploading…' : '+ Add photos'}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={busy} onChange={(e) => void upload(e.target.files)} />
        </label>
      </div>
      <p className="text-xs text-gray-500">Real photos of rooms, bathroom, kitchen and building front get approved faster. The first photo is the cover.</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((img, i) => (
          <div key={img.id} className="group relative aspect-[4/3] overflow-hidden rounded-lg bg-gray-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.thumbUrl} alt="" className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute left-1 top-1 rounded bg-brand-600 px-1.5 text-xs text-white">Cover</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-black/50 p-1 text-xs text-white">
              {i !== 0 ? <button type="button" onClick={() => void makeCover(img.id)}>Make cover</button> : <span />}
              <button type="button" onClick={() => void remove(img.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
