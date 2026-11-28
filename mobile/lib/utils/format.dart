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
