import type { KeywordKind } from './search.entity';

/**
 * Starting dictionary for the search box: English, Hinglish, Hindi and common misspellings.
 * Loaded into the search_keywords table by a migration; admins add more from the admin panel.
 */
const group = (kind: KeywordKind, value: string, words: string[]) => words.map((w) => [w, kind, value] as const);

export const DEFAULT_KEYWORDS: (readonly [string, KeywordKind, string])[] = [
  // ----- property type
  ...group('category', 'pg', ['pg', 'p g', 'p.g', 'p.g.', 'paying guest', 'paying guests', 'pgs', 'पीजी', 'पी जी']),
  ...group('category', 'hostel', ['hostel', 'hostels', 'hostal', 'hostle', 'chhatrawas', 'chatrawas', 'हॉस्टल', 'होस्टल', 'छात्रावास']),
  ...group('category', 'room', ['room', 'rooms', 'kamra', 'kamre', 'kamara', 'rk', '1rk', '1 rk', 'single room', 'कमरा', 'कमरे', 'रूम']),
  ...group('category', 'flat', ['flat', 'flats', 'apartment', 'apartments', 'appartment', 'apartmant', 'society flat', 'फ्लैट', 'फ़्लैट', 'अपार्टमेंट']),
  ...group('category', 'house', ['house', 'houses', 'independent house', 'independent', 'ghar', 'makaan', 'makan', 'kothi', 'villa', 'bungalow', 'मकान', 'घर', 'कोठी']),
  ...group('category', 'plot', ['plot', 'plots', 'land', 'zameen', 'jameen', 'zamin', 'bhoomi', 'प्लॉट', 'प्लाट', 'ज़मीन', 'जमीन']),
  ...group('category', 'commercial', ['shop', 'shops', 'dukan', 'dukaan', 'office', 'showroom', 'godown', 'warehouse', 'commercial', 'दुकान', 'ऑफिस']),

  // ----- rent or buy
  ...group('listing', 'rent', ['rent', 'on rent', 'for rent', 'rental', 'kiraya', 'kiraye', 'kiraaye', 'kiraye par', 'किराया', 'किराये']),
  ...group('listing', 'sale', ['buy', 'sale', 'for sale', 'resale', 'purchase', 'kharidna', 'kharid', 'bechna', 'खरीद', 'खरीदना', 'बिक्री']),

  // ----- who
  ...group('gender', 'male', ['boys', 'boy', 'male', 'gents', 'men', 'ladke', 'ladko', 'ladka', 'ladkon', 'chhatra', 'लड़के', 'लड़कों', 'लड़का']),
  ...group('gender', 'female', ['girls', 'girl', 'female', 'ladies', 'women', 'woman', 'ladki', 'ladkiyan', 'ladkiyon', 'chhatraa','लड़कियाँ', 'लड़कियों', 'लड़की']),

  // ----- food / furnishing
  ...group('food', 'true', ['food', 'with food', 'khana', 'khaana', 'mess', 'tiffin', 'meals', 'bhojan', 'खाना', 'भोजन', 'मेस']),
  ...group('furnishing', 'fully', ['furnished', 'fully furnished', 'full furnished', 'furnish']),
  ...group('furnishing', 'semi', ['semi furnished', 'semifurnished', 'semi-furnished', 'semi']),
  ...group('furnishing', 'unfurnished', ['unfurnished', 'un furnished', 'empty']),

  // ----- amenities
  ...group('amenity', 'wifi', ['wifi', 'wi-fi', 'wi fi', 'internet', 'वाईफाई']),
  ...group('amenity', 'ac', ['ac', 'a.c', 'a.c.', 'air conditioner', 'aircon', 'एसी']),
  ...group('amenity', 'cooler', ['cooler', 'कूलर']),
  ...group('amenity', 'geyser', ['geyser', 'gizer', 'hot water', 'गीज़र']),
  ...group('amenity', 'parking', ['parking', 'car parking', 'पार्किंग']),
  ...group('amenity', 'lift', ['lift', 'elevator']),
  ...group('amenity', 'cctv', ['cctv', 'camera']),
  ...group('amenity', 'laundry', ['laundry', 'washing', 'kapde dhona']),
  ...group('amenity', 'ro_water', ['ro', 'ro water', 'purifier', 'drinking water']),
  ...group('amenity', 'power_backup', ['power backup', 'inverter', 'generator']),
  ...group('amenity', 'attached_bathroom', ['attached bathroom', 'attached washroom', 'attached toilet', 'attached']),
  ...group('amenity', 'study_table', ['study table', 'table chair']),
  ...group('amenity', 'gym', ['gym']),
  ...group('amenity', 'balcony', ['balcony']),
  ...group('amenity', 'kitchen', ['kitchen', 'rasoi']),

  // ----- cities
  ...group('city', 'kota', ['kota', 'kotah', 'कोटा']),
  ...group('city', 'jaipur', ['jaipur', 'jpr', 'pink city', 'जयपुर']),
  ...group('city', 'sikar', ['sikar', 'seekar', 'सीकर']),
  ...group('city', 'ajmer', ['ajmer', 'अजमेर']),
  ...group('city', 'delhi', ['delhi', 'new delhi', 'dilli', 'दिल्ली']),

  // ----- quick filters
  ...group('flag', 'noBrokerage', ['no brokerage', 'without brokerage', 'bina brokerage', 'no broker', 'brokerage free', 'zero brokerage', 'बिना ब्रोकरेज']),
  ...group('flag', 'ownerOnly', ['owner', 'direct owner', 'by owner', 'malik', 'मालिक']),
  ...group('flag', 'verifiedOnly', ['verified', 'trusted', 'वेरिफ़ाइड']),
  ...group('sort', 'price_asc', ['cheap', 'cheapest', 'low budget', 'budget', 'sasta', 'saste', 'sasti', 'affordable', 'सस्ता']),

  // ----- spellings and Hindi words → search word
  ...group('synonym', 'talwandi', ['talwndi', 'talwandee', 'तलवंडी']),
  ...group('synonym', 'landmark city', ['landmark', 'लैंडमार्क सिटी']),
  ...group('synonym', 'rajeev gandhi nagar', ['rajiv gandhi nagar', 'rg nagar', 'राजीव गांधी नगर']),
  ...group('synonym', 'mukherjee nagar', ['mukharji nagar', 'mukherji nagar', 'मुखर्जी नगर']),
  ...group('synonym', 'allen', ['alen', 'allen career', 'एलन']),
  ...group('synonym', 'metro', ['मेट्रो']),
  ...group('synonym', 'metro', ['metro ke paas']),

  // ----- words that carry no meaning in a search
  ...group('stop', '', [
    'near', 'in', 'at', 'for', 'with', 'and', 'the', 'a', 'an', 'of', 'to', 'on', 'nearby', 'available', 'best', 'good', 'new',
    'ke', 'ki', 'ka', 'ko', 'me', 'mein', 'mai', 'paas', 'pass', 'pas', 'wala', 'wali', 'wale', 'chahiye', 'chaiye', 'hai', 'h',
    'please', 'pls', 'want', 'need', 'looking', 'mujhe', 'koi', 'ek', 'से', 'में', 'के', 'की', 'का', 'पास', 'चाहिए',
  ]),
];
