import 'package:flutter_test/flutter_test.dart';
import 'package:property_app/models.dart';
import 'package:property_app/utils/format.dart';

void main() {
  test('formatPrice uses Indian units', () {
    expect(formatPrice(8500), '₹8,500');
    expect(formatPrice(1250000), '₹12.5 L');
    expect(formatPrice(12000000), '₹1.2 Cr');
  });

  test('SearchFilters builds the API query', () {
    final f = SearchFilters()
      ..city = 'kota'
      ..categories = {'pg', 'hostel'}
      ..noBrokerage = true
      ..verifiedOnly = true
      ..sort = 'distance';
    final q = f.toQuery(2);
    expect(q['city'], 'kota');
    expect(q['categories'], 'pg,hostel');
    expect(q['noBrokerage'], true);
    expect(q['verifiedOnly'], true);
    expect(q['page'], 2);
    expect(q['sort'], 'newest', reason: 'distance sort needs a location');
  });

  test('Home mode switch maps to listing type and categories', () {
    final pg = SearchFilters().withMode('pg');
    expect(pg.listingType, 'rent');
    expect(pg.categories, {'pg', 'hostel'});
    expect(pg.mode, 'pg');
    final buy = pg.withMode('buy');
    expect(buy.listingType, 'sale');
    expect(buy.categories, isEmpty);
    expect(SearchFilters().mode, 'rent');
  });

  test('distanceKm and formatKm', () {
    final d = distanceKm(25.1405, 75.8427, 25.1287, 75.8467);
    expect(d, closeTo(1.37, 0.05));
    expect(formatKm(0.8), '800 m');
    expect(formatKm(1.37), '1.4 km');
  });

  test('Enquiry stage follows support status', () {
    Enquiry e(String s) => Enquiry.fromJson({'id': '1', 'status': s, 'channel': 'call', 'createdAt': '2026-11-28T10:00:00Z', 'property': null});
    expect(e('new').stage, 1);
    expect(e('contacted').stage, 2);
    expect(e('visit_scheduled').stage, 3);
  });
}
