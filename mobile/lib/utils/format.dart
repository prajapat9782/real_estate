import 'dart:math' as math;

import 'package:intl/intl.dart';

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
      'per_month' => '/month',
      'per_bed_month' => '/bed/month',
      _ => '',
    };

const categoryLabel = {
  'flat': 'Flat',
  'house': 'House',
  'room': 'Room',
  'pg': 'PG',
  'hostel': 'Hostel',
  'plot': 'Plot',
  'commercial': 'Commercial',
};

const sellerLabel = {
  'owner': 'Owner',
  'broker': 'Broker / Agent',
  'pg_owner': 'PG / Hostel owner',
  'builder': 'Builder',
};

const statusLabel = {
  'pending': 'Under review',
  'active': 'Live',
  'rejected': 'Needs changes',
  'paused': 'Paused',
  'rented': 'Rented',
  'sold': 'Sold',
};

const amenityLabel = {
  'wifi': 'WiFi', 'ac': 'AC', 'cooler': 'Cooler', 'geyser': 'Geyser', 'parking': 'Parking',
  'power_backup': 'Power backup', 'lift': 'Lift', 'cctv': 'CCTV', 'security_guard': 'Security guard',
  'warden': 'Warden', 'laundry': 'Laundry', 'housekeeping': 'Housekeeping', 'ro_water': 'RO water',
  'study_table': 'Study table', 'wardrobe': 'Wardrobe', 'fridge': 'Fridge', 'tv': 'TV',
  'washing_machine': 'Washing machine', 'gym': 'Gym', 'attached_bathroom': 'Attached bathroom',
  'balcony': 'Balcony', 'kitchen': 'Kitchen',
};

String cityName(String slug) => slug.isEmpty ? slug : slug[0].toUpperCase() + slug.substring(1);

List<String> shortSpecs(Property p) => [
      if (p.bhk != null) '${p.bhk} BHK',
      if (p.sharing != null) p.sharing == 1 ? 'Single room' : '${p.sharing} sharing',
      if (p.furnishing != null)
        switch (p.furnishing) {
          'fully' => 'Furnished',
          'semi' => 'Semi-furnished',
          _ => 'Unfurnished',
        },
      if (p.genderPreference != 'any') p.genderPreference == 'male' ? 'Boys' : 'Girls',
      if (p.foodIncluded) 'Food included',
      if (p.areaSqft != null) '${p.areaSqft} sq ft',
    ];

/// "/bed", "/month" or "" (sale) for compact price labels.
String shortSuffix(String unit) => switch (unit) {
      'per_month' => '/month',
      'per_bed_month' => '/bed',
      _ => '',
    };

/// 1.2 km / 800 m
String formatKm(double km) => km < 1 ? '${(km * 1000).round()} m' : '${km.toStringAsFixed(1)} km';

String timeAgo(DateTime t) {
  final d = DateTime.now().difference(t);
  if (d.inMinutes < 1) return 'Just now';
  if (d.inMinutes < 60) return '${d.inMinutes} min ago';
  if (d.inHours < 24) return '${d.inHours} hr ago';
  if (d.inDays == 1) return 'Yesterday';
  if (d.inDays < 7) return '${d.inDays} days ago';
  return DateFormat('d MMM').format(t);
}

String initials(String? name, String phone) {
  final n = (name ?? '').trim();
  if (n.isEmpty) return phone.substring(phone.length - 2);
  final parts = n.split(RegExp(r'\s+'));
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
