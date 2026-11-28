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
      ..sort = 'distance';
    final q = f.toQuery(2);
    expect(q['city'], 'kota');
    expect(q['categories'], 'pg,hostel');
    expect(q['noBrokerage'], true);
    expect(q['page'], 2);
    expect(q['sort'], 'newest', reason: 'distance sort needs a location');
  });
}
