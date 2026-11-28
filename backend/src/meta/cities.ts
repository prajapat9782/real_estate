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
  },
  {
    slug: 'jaipur',
    name: 'Jaipur',
    nameHi: 'जयपुर',
    state: 'Rajasthan',
    lat: 26.9124,
    lng: 75.7873,
    localities: ['Gopalpura', 'Mansarovar', 'Malviya Nagar', 'Jagatpura', 'Vaishali Nagar', 'Pratap Nagar', 'Tonk Road', 'Raja Park'],
  },
  {
    slug: 'sikar',
    name: 'Sikar',
    nameHi: 'सीकर',
    state: 'Rajasthan',
    lat: 27.6094,
    lng: 75.1399,
    localities: ['Piprali Road', 'Nawalgarh Road', 'Jaipur Road', 'Radhakishanpura', 'Bajaj Road'],
  },
  {
    slug: 'ajmer',
    name: 'Ajmer',
    nameHi: 'अजमेर',
    state: 'Rajasthan',
    lat: 26.4499,
    lng: 74.6399,
    localities: ['Vaishali Nagar', 'Pushkar Road', 'Civil Lines', 'Adarsh Nagar', 'Panchsheel Nagar'],
  },
  {
    slug: 'delhi',
    name: 'Delhi',
    nameHi: 'दिल्ली',
    state: 'Delhi',
    lat: 28.6139,
    lng: 77.209,
    localities: ['Mukherjee Nagar', 'Old Rajinder Nagar', 'Laxmi Nagar', 'Kamla Nagar', 'GTB Nagar', 'Ber Sarai', 'Karol Bagh'],
  },
];

export const AMENITIES = [
  'wifi', 'ac', 'cooler', 'geyser', 'parking', 'power_backup', 'lift', 'cctv', 'security_guard',
  'warden', 'laundry', 'housekeeping', 'ro_water', 'study_table', 'wardrobe', 'fridge', 'tv',
  'washing_machine', 'gym', 'attached_bathroom', 'balcony', 'kitchen',
] as const;
