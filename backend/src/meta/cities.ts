/**
 * Launch cities. Coordinates are approximate city centres, used for the map and "near me" defaults.
 * Add more localities and landmarks here (or move to a DB table later when admins need to edit them).
 */
export interface CityInfo {
  slug: string;
  name: string;
  nameHi: string;
  state: string;
  lat: number;
  lng: number;
  localities: string[];
  /** Coaching institutes, colleges, stations: used for tag suggestions and search autocomplete. */
  landmarks: string[];
}

export const CITIES: CityInfo[] = [
  {
    slug: 'kota',
    name: 'Kota',
    nameHi: 'कोटा',
    state: 'Rajasthan',
    lat: 25.2138,
    lng: 75.8648,
    localities: ['Talwandi', 'Rajeev Gandhi Nagar', 'Landmark City', 'Kunhari', 'Mahaveer Nagar', 'Indra Vihar', 'Jawahar Nagar', 'Vigyan Nagar'],
    landmarks: ['Allen Samyak', 'Allen Sankalp', 'Resonance', 'Motion Education', 'Vibrant Academy', 'Kota Junction', 'City Mall'],
  },
  {
    slug: 'jaipur',
    name: 'Jaipur',
    nameHi: 'जयपुर',
    state: 'Rajasthan',
    lat: 26.9124,
    lng: 75.7873,
    localities: ['Gopalpura', 'Mansarovar', 'Malviya Nagar', 'Jagatpura', 'Vaishali Nagar', 'Pratap Nagar', 'Tonk Road', 'Raja Park'],
    landmarks: ['MNIT', 'Manipal University', 'JECRC', 'Sindhi Camp', 'Jaipur Junction', 'Metro station', 'Rajasthan University'],
  },
  {
    slug: 'sikar',
    name: 'Sikar',
    nameHi: 'सीकर',
    state: 'Rajasthan',
    lat: 27.6094,
    lng: 75.1399,
    localities: ['Piprali Road', 'Nawalgarh Road', 'Jaipur Road', 'Radhakishanpura', 'Bajaj Road'],
    landmarks: ['CLC Sikar', 'Matrix Academy', 'Gurukripa', 'Prince Academy', 'Sikar bus stand'],
  },
  {
    slug: 'ajmer',
    name: 'Ajmer',
    nameHi: 'अजमेर',
    state: 'Rajasthan',
    lat: 26.4499,
    lng: 74.6399,
    localities: ['Vaishali Nagar', 'Pushkar Road', 'Civil Lines', 'Adarsh Nagar', 'Panchsheel Nagar'],
    landmarks: ['MDS University', 'Ajmer Junction', 'JLN Hospital', 'Government College'],
  },
  {
    slug: 'delhi',
    name: 'Delhi',
    nameHi: 'दिल्ली',
    state: 'Delhi',
    lat: 28.6139,
    lng: 77.209,
    localities: ['Mukherjee Nagar', 'Old Rajinder Nagar', 'Laxmi Nagar', 'Kamla Nagar', 'GTB Nagar', 'Ber Sarai', 'Karol Bagh'],
    landmarks: ['Vajiram & Ravi', 'Drishti IAS', 'North Campus (DU)', 'Metro station', 'Karol Bagh market'],
  },
];

export const AMENITIES = [
  'wifi', 'ac', 'cooler', 'geyser', 'parking', 'power_backup', 'lift', 'cctv', 'security_guard',
  'warden', 'laundry', 'housekeeping', 'ro_water', 'study_table', 'wardrobe', 'fridge', 'tv',
  'washing_machine', 'gym', 'attached_bathroom', 'balcony', 'kitchen',
] as const;

/** Ready-made tags sellers can tap; they may also type their own. */
export const GENERAL_TAGS = [
  'Near metro', 'Near bus stand', 'Near market', 'Main road', 'Quiet area', 'Ground floor',
  'Separate entry', 'Girls only floor', '24x7 water', 'Owner lives here', 'Newly built',
  'Bike parking', 'Biometric entry', 'Tiffin available', 'Corner property', 'Pet friendly',
] as const;

/** Owner's conditions (documents to bring, rules). Shown on the listing as "Owner's requirements". */
export const REQUIREMENTS = [
  'id_proof', 'college_id', 'police_verification', 'local_guardian', 'parents_visit', 'rent_agreement',
  'passport_photos', 'advance_rent', 'veg_only', 'no_smoking', 'no_alcohol', 'no_night_visitors',
  'students_only', 'working_only', 'family_only',
] as const;

/** English names, also put into the search text so "police verification" or "veg" finds listings. */
export const REQUIREMENT_LABEL: Record<(typeof REQUIREMENTS)[number], string> = {
  id_proof: 'ID proof (Aadhaar)',
  college_id: 'College / coaching ID',
  police_verification: 'Police verification',
  local_guardian: 'Local guardian details',
  parents_visit: 'Parents must visit once',
  rent_agreement: 'Rent agreement',
  passport_photos: 'Passport size photos',
  advance_rent: 'Advance rent',
  veg_only: 'Veg food only',
  no_smoking: 'No smoking',
  no_alcohol: 'No alcohol',
  no_night_visitors: 'No visitors at night',
  students_only: 'Students only',
  working_only: 'Working people only',
  family_only: 'Family only',
};
