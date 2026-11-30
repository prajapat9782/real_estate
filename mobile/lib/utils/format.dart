import 'dart:math' as math;

import 'package:intl/intl.dart';

import '../i18n/i18n.dart';
import '../models.dart';

final _inr = NumberFormat.decimalPattern('en_IN');

String _trim(double x) => x.toStringAsFixed(2).replaceAll(RegExp(r'\.?0+$'), '');

/// ₹8,500 · ₹12.5 L · ₹1.2 Cr
String formatPrice(int n) {
  if (n >= 10000000) return '₹${_trim(n / 10000000)} Cr';
  if (n >= 100000) return '₹${_trim(n / 100000)} L';
  return '₹${_inr.format(n)}';
}

String priceSuffix(String unit) => switch (unit) {
      'per_month' => '/month'.tr,
      'per_bed_month' => '/bed/month'.tr,
      _ => '',
    };

/// Labels are getters so they follow the chosen language.
Map<String, String> get categoryLabel => _tr(_categoryLabel);
const _categoryLabel = {
  'flat': 'Flat',
  'house': 'House',
  'room': 'Room',
  'pg': 'PG',
  'hostel': 'Hostel',
  'plot': 'Plot',
  'commercial': 'Commercial',
};

Map<String, String> get sellerLabel => _tr(_sellerLabel);
const _sellerLabel = {
  'owner': 'Owner',
  'broker': 'Broker / Agent',
  'pg_owner': 'PG / Hostel owner',
  'builder': 'Builder',
};

Map<String, String> get statusLabel => _tr(_statusLabel);
const _statusLabel = {
  'pending': 'Under review',
  'active': 'Live',
  'rejected': 'Needs changes',
  'paused': 'Paused',
  'rented': 'Rented',
  'sold': 'Sold',
};

Map<String, String> get amenityLabel => _tr(_amenityLabel);
const _amenityLabel = {
  'wifi': 'WiFi', 'ac': 'AC', 'cooler': 'Cooler', 'geyser': 'Geyser', 'parking': 'Parking',
  'power_backup': 'Power backup', 'lift': 'Lift', 'cctv': 'CCTV', 'security_guard': 'Security guard',
  'warden': 'Warden', 'laundry': 'Laundry', 'housekeeping': 'Housekeeping', 'ro_water': 'RO water',
  'study_table': 'Study table', 'wardrobe': 'Wardrobe', 'fridge': 'Fridge', 'tv': 'TV',
  'washing_machine': 'Washing machine', 'gym': 'Gym', 'attached_bathroom': 'Attached bathroom',
  'balcony': 'Balcony', 'kitchen': 'Kitchen',
};

Map<String, String> _tr(Map<String, String> m) => m.map((k, v) => MapEntry(k, v.tr));

String cityName(String slug) => slug.isEmpty ? slug : (slug[0].toUpperCase() + slug.substring(1)).tr;

List<String> shortSpecs(Property p) => [
      if (p.bhk != null) '${p.bhk} BHK',
      if (p.sharing != null) p.sharing == 1 ? 'Single room'.tr : '{n} sharing'.trf({'n': p.sharing}),
      if (p.furnishing != null)
        switch (p.furnishing) {
          'fully' => 'Furnished'.tr,
          'semi' => 'Semi-furnished'.tr,
          _ => 'Unfurnished'.tr,
        },
      if (p.genderPreference != 'any') (p.genderPreference == 'male' ? 'Boys' : 'Girls').tr,
      if (p.foodIncluded) 'Food included'.tr,
      if (p.areaSqft != null) '{n} sq ft'.trf({'n': p.areaSqft}),
    ];

/// "/bed", "/month" or "" (sale) for compact price labels.
String shortSuffix(String unit) => switch (unit) {
      'per_month' => '/month'.tr,
      'per_bed_month' => '/bed'.tr,
      _ => '',
    };

/// 1.2 km / 800 m
String formatKm(double km) => km < 1 ? '{n} m'.trf({'n': (km * 1000).round()}) : '{n} km'.trf({'n': km.toStringAsFixed(1)});

String timeAgo(DateTime t) {
  final d = DateTime.now().difference(t);
  if (d.inMinutes < 1) return 'Just now'.tr;
  if (d.inMinutes < 60) return '{n} min ago'.trf({'n': d.inMinutes});
  if (d.inHours < 24) return '{n} hr ago'.trf({'n': d.inHours});
  if (d.inDays == 1) return 'Yesterday'.tr;
  if (d.inDays < 7) return '{n} days ago'.trf({'n': d.inDays});
  return DateFormat('d MMM').format(t);
}

String initials(String? name, String phone) {
  final n = (name ?? '').trim();
  if (n.isEmpty) return phone.substring(phone.length - 2);
  final parts = n.split(RegExp(r'\s+')).map((w) => w.replaceAll(RegExp(r'[^\p{L}\p{N}]', unicode: true), '')).where((w) => w.isNotEmpty).toList();
  if (parts.isEmpty) return phone.substring(phone.length - 2);
  return (parts.first[0] + (parts.length > 1 ? parts.last[0] : '')).toUpperCase();
}

/// Straight-line distance in km between two points (haversine).
double distanceKm(double lat1, double lng1, double lat2, double lng2) {
  double rad(double d) => d * math.pi / 180;
  final dLat = rad(lat2 - lat1);
  final dLng = rad(lng2 - lng1);
  final a = math.pow(math.sin(dLat / 2), 2) + math.cos(rad(lat1)) * math.cos(rad(lat2)) * math.pow(math.sin(dLng / 2), 2);
  return 2 * 6371 * math.asin(math.sqrt(a));
}

/// +919876543210 → +91 98765 43210
String prettyPhone(String phone) {
  final d = phone.replaceAll(RegExp(r'\D'), '');
  final local = d.length > 10 ? d.substring(d.length - 10) : d;
  return local.length == 10 ? '+91 ${local.substring(0, 5)} ${local.substring(5)}' : phone;
}

/// Owner's requirements: documents to bring (docs) and house rules (rules).
const requirementList = [
  ('id_proof', 'ID proof (Aadhaar)', 'docs'),
  ('college_id', 'College / coaching ID', 'docs'),
  ('police_verification', 'Police verification', 'docs'),
  ('local_guardian', 'Local guardian details', 'docs'),
  ('parents_visit', 'Parents must visit once', 'docs'),
  ('rent_agreement', 'Rent agreement', 'docs'),
  ('passport_photos', 'Passport size photos', 'docs'),
  ('advance_rent', 'Advance rent', 'docs'),
  ('veg_only', 'Veg food only', 'rules'),
  ('no_smoking', 'No smoking', 'rules'),
  ('no_alcohol', 'No alcohol', 'rules'),
  ('no_night_visitors', 'No visitors at night', 'rules'),
  ('students_only', 'Students only', 'rules'),
  ('working_only', 'Working people only', 'rules'),
  ('family_only', 'Family only', 'rules'),
];
String requirementLabel(String id) => (requirementList.where((r) => r.$1 == id).firstOrNull?.$2 ?? id).tr;

/// Chips for "what we understood from your search".
List<String> understoodChips(Map<String, dynamic>? u) {
  if (u == null) return const [];
  List<String> list(String k) => (u[k] as List? ?? const []).map((e) => e.toString()).toList();
  return [
    if (u['listingType'] != null) (u['listingType'] == 'rent' ? 'Rent' : 'Buy').tr,
    ...list('categories').map((c) => categoryLabel[c] ?? c),
    ...list('bhk').map((b) => '$b BHK'),
    if (u['gender'] != null) (u['gender'] == 'male' ? 'Boys' : 'Girls').tr,
    if (u['city'] != null) cityName(u['city'] as String),
    if (u['maxPrice'] != null) 'Up to {price}'.trf({'price': formatPrice((u['maxPrice'] as num).toInt())}),
    if (u['minPrice'] != null) 'From {price}'.trf({'price': formatPrice((u['minPrice'] as num).toInt())}),
    if (u['foodIncluded'] == true) 'Food included'.tr,
    ...list('amenities').map((a) => amenityLabel[a] ?? a),
    if (u['noBrokerage'] == true) 'No brokerage'.tr,
    if (u['ownerOnly'] == true) 'Direct owner'.tr,
    if (u['verifiedOnly'] == true) 'Verified'.tr,
    if (u['sort'] == 'price_asc') 'Cheapest first'.tr,
    ...list('words').map((w) => '“$w”'),
  ];
}

/// Shown above results when the exact search found nothing.
String relaxedNote(String code) => switch (code) {
      'some_words' => 'No exact match. Showing places that match some of your words.',
      'without_words' => 'No exact match for your words. Showing places with your filters.',
      'wider_area' => 'Nothing that close. Showing places a little further away.',
      'higher_budget' => 'Nothing in your budget yet. Showing the closest prices.',
      'other_types' => 'No exact match. Showing other types of places nearby.',
      'any_in_city' => 'No exact match. Showing what is available in this city.',
      _ => 'No exact match. Showing similar places with fewer filters.',
    }.tr;
