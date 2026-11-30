'use client';

import { ArrowLeft, ArrowRight, Camera, Check, CheckCircle2, LocateFixed, MapPin, Minus, Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useAppData, useT } from '@/lib/app-data';
import { useAuth } from '@/lib/auth';
import { AMENITY_LABEL, CATEGORY_LABEL, formatPrice, REQUIREMENT_LABEL, REQUIREMENTS, SELLER_LABEL } from '@/lib/format';
import type { Category, Property, PropertyImage, Role } from '@/lib/types';
import { SubmittedDialog } from './dialogs';
import { CheckTile, Chip, cx, Pill, PhotoPlaceholder, Segmented, StepBar, Switch } from './ui';

const SELLER: Role[] = ['owner', 'broker', 'pg_owner', 'builder'];
const TYPES: [Category, string][] = [['pg', 'per bed'], ['hostel', 'per bed'], ['room', 'single room'], ['flat', '1–4 BHK'], ['house', 'independent'], ['plot', 'land']];
const AMENITIES = ['wifi', 'ac', 'cooler', 'geyser', 'ro_water', 'study_table', 'laundry', 'cctv', 'warden', 'parking', 'power_backup', 'attached_bathroom', 'kitchen', 'lift'];
const MAX_PHOTOS = 15;

/** Shrinks big phone photos in the browser before upload (server converts to webp and strips GPS anyway). */
async function downscale(file: File, maxSide = 1800): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 2_000_000) return file;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b ?? file), 'image/jpeg', 0.85));
  } catch {
    return file;
  }
}

function Stepper({ value, onChange, min = 1, max = 6, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string }) {
  const t = useT();
  return (
    <div role="group" aria-label={label} className="flex h-[52px] items-center justify-between rounded-xl border border-line-2 px-1">
      <button type="button" aria-label={t('Fewer')} disabled={value <= min} onClick={() => onChange(value - 1)} className="flex size-[42px] items-center justify-center rounded-[10px] bg-fill disabled:opacity-40"><Minus size={18} /></button>
      <span className="font-display text-lg font-bold" aria-live="polite">{value}</span>
      <button type="button" aria-label={t('More')} disabled={value >= max} onClick={() => onChange(value + 1)} className="flex size-[42px] items-center justify-center rounded-[10px] bg-fill disabled:opacity-40"><Plus size={18} /></button>
    </div>
  );
}

/** Add or edit a property in 4 steps: details → photos → price & rules → review. Photos upload after the listing is saved. */
/** prefill: from an "N people are looking" message (city, locality, listingType, category, gender, food). */
export function PropertyWizard({ propertyId, startStep = 0, prefill }: { propertyId?: string; startStep?: number; prefill?: Record<string, string> }) {
  const t = useT();
  const router = useRouter();
  const { user } = useAuth();
  const { cities, city: prefCity } = useAppData();
  const isEdit = !!propertyId;
  const roles = (user?.roles ?? []).filter((r) => SELLER.includes(r));

  const [step, setStep] = useState(startStep);
  const [loading, setLoading] = useState(isEdit);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [listingNo, setListingNo] = useState<number | null>(null);

  // details
  const [postedAs, setPostedAs] = useState<Role | null>(null);
  const [listingType, setListingType] = useState<'rent' | 'sale'>('rent');
  const [category, setCategory] = useState<Category>('pg');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState(prefCity);
  const [locality, setLocality] = useState('');
  const [address, setAddress] = useState('');
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [coords, setCoords] = useState('');
  // photos
  const [existing, setExisting] = useState<PropertyImage[]>([]);
  const [files, setFiles] = useState<{ blob: Blob; url: string }[]>([]);
  // price & rules
  const [price, setPrice] = useState('');
  const [deposit, setDeposit] = useState('');
  const [brokerage, setBrokerage] = useState('');
  const [sharing, setSharing] = useState(2);
  const [bhk, setBhk] = useState(1);
  const [gender, setGender] = useState<'any' | 'male' | 'female'>('any');
  const [food, setFood] = useState(true);
  const [negotiable, setNegotiable] = useState(false);
  const [furnishing, setFurnishing] = useState<'fully' | 'semi' | 'unfurnished'>('semi');
  const [amenities, setAmenities] = useState<string[]>([]);
  // seller's words
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [tagIdeas, setTagIdeas] = useState<string[]>([]);
  const [requirements, setRequirements] = useState<string[]>([]);
  const [reqNote, setReqNote] = useState('');

  const isPg = category === 'pg' || category === 'hostel';
  const isRent = listingType === 'rent';
  const asRole = postedAs ?? roles[0];
  const isBroker = asRole === 'broker';
  const localities = cities.find((c) => c.slug === city)?.localities ?? [];

  useEffect(() => {
    if (!isEdit) return;
    api<Property>(`/properties/${propertyId}`)
      .then((p) => {
        setListingNo(p.listingNo);
        setListingType(p.listingType);
        setCategory(p.category);
        setTitle(p.title);
        setDescription(p.description ?? '');
        setCity(p.city);
        setLocality(p.locality);
        setAddress(p.address ?? '');
        setPoint({ lat: p.lat, lng: p.lng });
        setCoords(`${p.lat}, ${p.lng}`);
        setExisting(p.images);
        setPrice(String(p.price));
        setDeposit(p.deposit ? String(p.deposit) : '');
        setBrokerage(p.brokerage ? String(p.brokerage) : '');
        setSharing(p.sharing ?? 2);
        setBhk(p.bhk ?? 1);
        setGender(p.genderPreference);
        setFood(p.foodIncluded);
        setNegotiable(p.priceNegotiable);
        setFurnishing(p.furnishing ?? 'semi');
        setAmenities(p.amenities);
        setTags(p.tags ?? []);
        setRequirements(p.requirements ?? []);
        setReqNote(p.requirementsNote ?? '');
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [isEdit, propertyId]);

  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.url)), [files]);

  useEffect(() => {
    if (isEdit || !prefill) return;
    if (prefill.city) setCity(prefill.city);
    if (prefill.locality) setLocality(prefill.locality);
    if (prefill.listingType === 'rent' || prefill.listingType === 'sale') setListingType(prefill.listingType);
    if (prefill.category && TYPES.some(([id]) => id === prefill.category)) setCategory(prefill.category as Category);
    if (prefill.gender === 'male' || prefill.gender === 'female') setGender(prefill.gender);
    if (prefill.food === 'true') setFood(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    api<{ suggested: string[]; popular: string[] }>(`/search/tags?city=${city}`)
      .then((r) => setTagIdeas([...new Set([...r.suggested, ...r.popular])]))
      .catch(() => setTagIdeas([]));
  }, [city]);
  const addTag = (raw: string) => {
    const tag = raw.replace(/\s+/g, ' ').trim().slice(0, 30);
    if (tag.length < 2 || tags.length >= 10 || tags.some((x) => x.toLowerCase() === tag.toLowerCase())) return;
    setTags([...tags, tag]);
    setTagInput('');
  };
  const toggleReq = (id: string) => setRequirements((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const validate = (s: number): string | null => {
    if (s === 0) {
      if (title.trim().length < 10) return t('Add a title of at least 10 letters');
      if (locality.trim().length < 2) return t('Add the locality');
      if (!point) return t('Set the exact location');
    }
    if (s === 1 && existing.length + files.length === 0) return t('Add at least one photo');
    if (s === 2 && !(Number(price) > 0)) return t('Add the price');
    return null;
  };
  const next = () => {
    const err = validate(step);
    setError(err ?? '');
    if (!err) {
      setStep(step + 1);
      window.scrollTo({ top: 0 });
    }
  };
  const back = () => (step === 0 ? router.push('/seller') : setStep(step - 1));

  const useMyLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        setPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setCoords(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`);
      },
      () => setError(t('Allow location access in your browser, or paste the numbers from a map.')),
    );
  };
  const onCoords = (v: string) => {
    setCoords(v);
    const m = v.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
    setPoint(m ? { lat: Number(m[1]), lng: Number(m[2]) } : null);
  };

  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    const room = MAX_PHOTOS - existing.length - files.length;
    const picked = await Promise.all(Array.from(list).slice(0, room).map(async (f) => {
      const blob = await downscale(f);
      return { blob, url: URL.createObjectURL(blob) };
    }));
    setFiles((cur) => [...cur, ...picked]);
  };
  const removeExisting = async (img: PropertyImage) => {
    await api(`/properties/${propertyId}/images/${img.id}`, { method: 'DELETE' });
    setExisting((cur) => cur.filter((i) => i.id !== img.id));
  };

  const body = () => ({
    listingType,
    category,
    title: title.trim(),
    ...(description.trim() ? { description: description.trim() } : {}),
    city,
    locality: locality.trim(),
    ...(address.trim() ? { address: address.trim() } : {}),
    lat: point!.lat,
    lng: point!.lng,
    price: Number(price),
    priceUnit: !isRent ? 'total' : isPg ? 'per_bed_month' : 'per_month',
    deposit: Number(deposit) || 0,
    brokerage: isBroker ? Number(brokerage) || 0 : 0,
    priceNegotiable: negotiable,
    furnishing,
    amenities,
    tags,
    requirements,
    requirementsNote: reqNote.trim(),
    ...(!isPg && category !== 'plot' ? { bhk } : {}),
    ...(isRent ? { genderPreference: gender } : {}),
    ...(isPg ? { sharing, foodIncluded: food } : {}),
    ...(!isEdit && roles.length > 1 ? { postedAs: asRole } : {}),
  });

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const saved = isEdit
        ? await api<Property>(`/properties/${propertyId}`, { method: 'PATCH', body: body() })
        : await api<Property>('/properties', { method: 'POST', body: body() });
      for (let i = 0; i < files.length; i += 10) {
        const form = new FormData();
        files.slice(i, i + 10).forEach((f, n) => form.append('images', f.blob, `photo-${i + n}.jpg`));
        await api(`/properties/${saved.id}/images`, { method: 'POST', body: form });
      }
      setSubmitted(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const cityLabel = useMemo(() => cities.find((c) => c.slug === city)?.name ?? city, [cities, city]);
  const cover = existing[0]?.thumbUrl ?? files[0]?.url;

  if (loading) return <p className="py-10 text-center text-sm text-muted">{t('Loading…')}</p>;
  if (roles.length === 0) {
    return <p className="text-sm">{t('First choose your seller type on')}{' '}<a href="/seller" className="font-semibold text-teal-dark">{t('My listings')}</a>.</p>;
  }

  const titles = ['What are you listing?', 'Add photos', 'Price and rules', 'Looks good?'];
  const subs = [null, 'Listings with 5 or more real photos get approved faster and get more calls.', null, 'This is how buyers will see your listing.'];
  const cta = ['Continue to photos', 'Continue to price', 'Review listing', isEdit ? 'Save & send for review' : 'Submit for review'];

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button onClick={back} className="-ml-2 flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted hover:text-midnight">
            {step === 0 ? <X size={18} aria-hidden /> : <ArrowLeft size={18} aria-hidden />} {t(step === 0 ? 'Close' : 'Back')}
          </button>
          <span className="text-[13px] font-semibold text-muted">{t('Step {n} of 4', { n: step + 1 })}</span>
        </div>
        <StepBar step={step + 1} />
        <div>
          <h1 className="font-display text-[26px] font-bold">{isEdit && step === 0 ? t('Edit listing #{n}', { n: listingNo ?? '' }) : t(titles[step])}</h1>
          {subs[step] && <p className="mt-1 text-sm text-muted">{t(subs[step]!)}</p>}
        </div>
      </div>

      {step === 0 && (
        <div className="flex flex-col gap-5">
          {!isEdit && roles.length > 1 && (
            <div>
              <span className="label">{t('Posting as')}</span>
              <div className="flex flex-wrap gap-2">{roles.map((r) => <Chip key={r} selected={asRole === r} onClick={() => setPostedAs(r)}>{t(SELLER_LABEL[r]!)}</Chip>)}</div>
            </div>
          )}
          <Segmented<'rent' | 'sale'> label={t('Rent or sell')} options={[['rent', 'Rent it out'], ['sale', 'Sell it']]} value={listingType} onChange={setListingType} />
          <fieldset>
            <legend className="label">{t('Property type')}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TYPES.map(([id, sub]) => <CheckTile key={id} label={t(CATEGORY_LABEL[id])} sub={t(sub)} selected={category === id} onClick={() => setCategory(id)} />)}
            </div>
          </fieldset>
          <div>
            <label htmlFor="w-title" className="label">{t('Title')}</label>
            <input id="w-title" className="input" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('e.g. Boys PG · 2 sharing with food')} />
          </div>
          <div>
            <span className="label">{t('City')}</span>
            <div className="flex flex-wrap gap-2">{cities.map((c) => <Chip key={c.slug} selected={city === c.slug} onClick={() => setCity(c.slug)}>{t(c.name)}</Chip>)}</div>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="w-loc" className="label">{t('Locality')}</label>
              <input id="w-loc" className="input" list="w-localities" value={locality} onChange={(e) => setLocality(e.target.value)} placeholder={t('e.g. Talwandi')} />
              <datalist id="w-localities">{localities.map((l) => <option key={l} value={l} />)}</datalist>
            </div>
            <div>
              <label htmlFor="w-addr" className="label">{t('Address')}{' '}<span className="font-normal text-muted">{t('(optional)')}</span></label>
              <input id="w-addr" className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t('Building, street')} />
            </div>
          </div>
          <div className={cx('flex flex-col gap-3 rounded-[14px] border-[1.5px] p-3.5', point ? 'border-teal bg-teal-tint' : 'border-dashed border-teal bg-teal-soft')}>
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal text-white">{point ? <Check size={20} aria-hidden /> : <MapPin size={20} aria-hidden />}</span>
              <div className="flex-1">
                <p className="text-sm font-semibold">{t(point ? 'Location set' : 'Set the exact location')}</p>
                <p className="text-xs text-teal-dark">{t('Use your current location, or paste the two numbers from Google Maps.')}</p>
              </div>
              <button type="button" onClick={useMyLocation} className="btn-teal-outline min-h-10 px-3 text-sm"><LocateFixed size={16} aria-hidden />{' '}{t('Use mine')}</button>
            </div>
            <label htmlFor="w-coords" className="sr-only">{t('Latitude, longitude')}</label>
            <input id="w-coords" className="input bg-white" value={coords} onChange={(e) => onCoords(e.target.value)} placeholder="25.1405, 75.8427" />
          </div>
          <div>
            <label htmlFor="w-desc" className="label">{t('Description')}{' '}<span className="font-normal text-muted">{t('(optional)')}</span></label>
            <textarea id="w-desc" className="input min-h-28" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('Rooms, rules, what is nearby…')} />
          </div>
          <div className="flex flex-col gap-2.5">
            <div>
              <label htmlFor="w-tag" className="label">{t('Tags')}{' '}<span className="font-normal text-muted">{t('(optional)')}</span></label>
              <p className="-mt-1 text-xs text-muted">{t('Words buyers search for: nearby coaching, metro, separate entry… Up to 10.')}</p>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <span key={tag} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-teal px-3 text-[13px] font-semibold text-white">
                    {t(tag)}
                    <button type="button" aria-label={t('Remove tag {name}', { name: tag })} onClick={() => setTags(tags.filter((x) => x !== tag))} className="-mr-1 flex size-6 items-center justify-center rounded-full hover:bg-white/20"><X size={13} /></button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                id="w-tag"
                className="input"
                maxLength={30}
                value={tagInput}
                disabled={tags.length >= 10}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagInput); } }}
                placeholder={t('Type a tag and press Enter')}
              />
              <button type="button" onClick={() => addTag(tagInput)} disabled={tagInput.trim().length < 2 || tags.length >= 10} className="btn-outline shrink-0 px-4"><Plus size={16} aria-hidden /> {t('Add')}</button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tagIdeas.filter((x) => !tags.some((y) => y.toLowerCase() === x.toLowerCase())).slice(0, 14).map((x) => (
                <button key={x} type="button" disabled={tags.length >= 10} onClick={() => addTag(x)} className="inline-flex min-h-8 items-center gap-1 rounded-full border border-dashed border-line-2 px-3 text-xs font-semibold text-ink-2 hover:border-teal hover:text-teal-dark disabled:opacity-40">
                  <Plus size={12} aria-hidden /> {t(x)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {[...existing.map((img) => ({ key: img.id, url: img.thumbUrl, remove: () => void removeExisting(img) })), ...files.map((f, i) => ({ key: f.url, url: f.url, remove: () => setFiles((cur) => cur.filter((_, n) => n !== i)) }))].map((ph, i) => (
              <div key={ph.key} className="relative aspect-square overflow-hidden rounded-[14px] bg-fill">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.url} alt="" className="h-full w-full object-cover" />
                {i === 0 && <Pill tone="dark" className="absolute top-2 left-2">{t('Cover')}</Pill>}
                <button type="button" onClick={ph.remove} aria-label={t('Remove photo')} className="absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-full bg-midnight/60 text-white"><X size={15} /></button>
              </div>
            ))}
            {existing.length + files.length < MAX_PHOTOS && (
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] border-dashed border-faint text-sm font-semibold hover:bg-ground">
                <Camera size={22} className="text-teal" aria-hidden />
                {t('Add photos')}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => void addFiles(e.target.files)} />
              </label>
            )}
          </div>
          <p className="text-[13px] text-muted">{t('{n} of {max} added · the first photo is the cover', { n: existing.length + files.length, max: MAX_PHOTOS })}</p>
          <div className="rounded-[14px] bg-ground p-3.5">
            <p className="mb-2 text-[13px] font-semibold">{t('Good photos to add')}</p>
            {['Room with bed', 'Bathroom', 'Kitchen or mess', 'Building from outside'].map((item) => (
              <p key={item} className="flex items-center gap-2.5 py-1 text-sm"><CheckCircle2 size={17} className="text-teal" aria-hidden /> {t(item)}</p>
            ))}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col items-center gap-1.5 rounded-[20px] bg-ground p-5">
            <label htmlFor="w-price" className="text-[13px] font-semibold text-muted">{t(!isRent ? 'Total price' : isPg ? 'Rent per bed, per month' : 'Rent per month')}</label>
            <div className="flex items-baseline gap-1">
              <span className="font-display text-[28px] font-bold text-muted">₹</span>
              <input id="w-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} placeholder="0" className="w-44 bg-transparent font-display text-[44px] font-bold outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="w-dep" className="label">{t(isRent ? 'Deposit' : 'Booking amount')}</label>
              <input id="w-dep" className="input" inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value.replace(/\D/g, ''))} placeholder="₹ 0" />
            </div>
            {category !== 'plot' && (
              <div>
                <span className="label">{t(isPg ? 'Persons per room' : 'BHK')}</span>
                <Stepper label={t(isPg ? 'Persons per room' : 'BHK')} value={isPg ? sharing : bhk} onChange={isPg ? setSharing : setBhk} />
              </div>
            )}
            {isBroker && (
              <div>
                <label htmlFor="w-brk" className="label">{t('Brokerage')}{' '}<span className="font-normal text-muted">{t('(0 = none)')}</span></label>
                <input id="w-brk" className="input" inputMode="numeric" value={brokerage} onChange={(e) => setBrokerage(e.target.value.replace(/\D/g, ''))} placeholder="₹ 0" />
              </div>
            )}
          </div>
          {isRent && (
            <div>
              <span className="label">{t('For')}</span>
              <Segmented<'any' | 'male' | 'female'> label={t('For')} options={[['any', 'Anyone'], ['male', 'Boys'], ['female', 'Girls']]} value={gender} onChange={setGender} />
            </div>
          )}
          <div>
            <span className="label">{t('Furnishing')}</span>
            <div className="flex flex-wrap gap-2">
              {([['fully', 'Furnished'], ['semi', 'Semi'], ['unfurnished', 'Unfurnished']] as const).map(([id, l]) => <Chip key={id} selected={furnishing === id} onClick={() => setFurnishing(id)}>{t(l)}</Chip>)}
            </div>
          </div>
          <div className="rounded-2xl border border-line px-3.5">
            {isPg && <Switch label={t('Food included')} hint={t('Breakfast and dinner')} checked={food} onChange={setFood} />}
            <Switch label={t('Price negotiable')} hint={t('Support can discuss the price')} checked={negotiable} onChange={setNegotiable} last />
          </div>
          <div>
            <span className="label">{t('What you offer')}</span>
            <div className="flex flex-wrap gap-2">
              {AMENITIES.map((a) => (
                <button key={a} type="button" aria-pressed={amenities.includes(a)} onClick={() => setAmenities((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]))} className={cx('inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold', amenities.includes(a) ? 'border-teal bg-teal-tint text-teal-dark' : 'border-line-2')}>
                  {amenities.includes(a) && <Check size={14} aria-hidden />} {t(AMENITY_LABEL[a] ?? a)}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3 rounded-2xl border border-line p-4">
            <div>
              <p className="text-[15px] font-semibold">{t("Owner's requirements")}</p>
              <p className="text-xs text-muted">{t('Documents and rules a tenant must follow. Buyers see these before they call.')}</p>
            </div>
            {(['docs', 'rules'] as const).map((g) => (
              <div key={g}>
                <p className="section-label mb-2">{t(g === 'docs' ? 'Documents' : 'House rules')}</p>
                <div className="flex flex-wrap gap-2">
                  {REQUIREMENTS.filter((r) => r.group === g).map((r) => (
                    <button key={r.id} type="button" aria-pressed={requirements.includes(r.id)} onClick={() => toggleReq(r.id)} className={cx('inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold', requirements.includes(r.id) ? 'border-saffron bg-saffron-tint text-saffron-text' : 'border-line-2')}>
                      {requirements.includes(r.id) && <Check size={14} aria-hidden />} {t(r.label)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div>
              <label htmlFor="w-req" className="label">{t('Anything else?')}{' '}<span className="font-normal text-muted">{t('(optional)')}</span></label>
              <textarea id="w-req" className="input min-h-20" maxLength={300} value={reqNote} onChange={(e) => setReqNote(e.target.value)} placeholder={t('e.g. Local guardian must live in the city')} />
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="flex flex-col gap-4">
          <div className="overflow-hidden rounded-2xl border border-line">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt="" className="aspect-[16/9] w-full object-cover" />
            ) : (
              <PhotoPlaceholder className="aspect-[16/9] w-full" />
            )}
            <div className="flex flex-col gap-1 p-4">
              <div className="flex items-baseline gap-2">
                <p className="min-w-0 flex-1 truncate text-base font-semibold">{title}</p>
                <p className="font-display text-[17px] font-bold">{formatPrice(Number(price) || 0)}</p>
              </div>
              <p className="text-[13px] text-muted">{locality}, {cityLabel}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {!(isBroker && Number(brokerage) > 0) && <Pill>{t('No brokerage')}</Pill>}
                {isPg && food && <Pill>{t('Food included')}</Pill>}
                {furnishing === 'fully' && <Pill>{t('Furnished')}</Pill>}
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-line px-3.5">
            {([
              ['Details', `${t(isRent ? '{type} for rent' : '{type} for sale', { type: t(CATEGORY_LABEL[category]) })} · ${locality}, ${cityLabel}`, 0],
              ['Photos', t('{n} photos · cover set', { n: existing.length + files.length }), 1],
              ['Price', `${formatPrice(Number(price) || 0)}${!isRent ? '' : isPg ? t('/bed') : t('/month')}${Number(deposit) ? ` · ${t('deposit {amount}', { amount: formatPrice(Number(deposit)) })}` : ''}`, 2],
              ['Rules', [isPg && t('{n} per room', { n: sharing }), isRent && gender !== 'any' && t(gender === 'male' ? 'boys' : 'girls'), isPg && food && t('food included'), t('{n} amenities', { n: amenities.length })].filter(Boolean).join(' · '), 2],
              ['Tags', tags.length ? tags.map((x) => t(x)).join(' · ') : t('None'), 0],
              ["Owner's requirements", requirements.length ? requirements.map((r) => t(REQUIREMENT_LABEL[r] ?? r)).join(' · ') : t('None'), 2],
            ] as [string, string, number][]).map(([l, v, s], i, arr) => (
              <div key={l} className={cx('flex min-h-14 items-center gap-3', i < arr.length - 1 && 'border-b border-hair')}>
                <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-teal text-white"><Check size={13} strokeWidth={3} aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{t(l)}</span>
                  <span className="block truncate text-xs text-muted">{v}</span>
                </span>
                <button onClick={() => setStep(s)} className="btn-quiet min-h-10 text-[13px]">{t('Edit')}</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-hair bg-white px-4 py-3 md:static md:mx-0 md:border-0 md:px-0">
        <div className="flex gap-2.5">
          {step > 0 && <button onClick={back} className="btn-outline min-h-[52px]">{t('Back')}</button>}
          <button onClick={step === 3 ? () => void submit() : next} disabled={busy} className="btn-primary min-h-[52px] flex-1">
            {busy ? t('Saving…') : t(cta[step])} {step === 3 && !busy && <ArrowRight size={18} aria-hidden />}
          </button>
        </div>
        {step === 3 && <p className="text-center text-xs text-muted">{t('Our team checks it before it goes live.')}</p>}
      </div>

      <SubmittedDialog open={submitted} isEdit={isEdit} onListings={() => router.push('/seller')} onAnother={() => { setSubmitted(false); router.push('/seller/new'); window.location.reload(); }} />
    </div>
  );
}
