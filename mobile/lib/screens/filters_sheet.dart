import 'package:geolocator/geolocator.dart';
import 'package:material_ui/material_ui.dart';

import '../models.dart';
import '../utils/format.dart';

class FiltersSheet extends StatefulWidget {
  final SearchFilters initial;
  final List<City> cities;
  const FiltersSheet({super.key, required this.initial, required this.cities});

  @override
  State<FiltersSheet> createState() => _FiltersSheetState();
}

class _FiltersSheetState extends State<FiltersSheet> {
  late SearchFilters f = widget.initial;
  late final _min = TextEditingController(text: f.minPrice?.toString() ?? '');
  late final _max = TextEditingController(text: f.maxPrice?.toString() ?? '');
  String? _locationError;

  @override
  void dispose() {
    _min.dispose();
    _max.dispose();
    super.dispose();
  }

  Future<void> _nearMe() async {
    try {
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        setState(() => _locationError = 'Allow location access to use this');
        return;
      }
      final pos = await Geolocator.getCurrentPosition();
      setState(() {
        f.lat = pos.latitude;
        f.lng = pos.longitude;
        f.sort = 'distance';
        _locationError = null;
      });
    } catch (e) {
      setState(() => _locationError = 'Could not get location');
    }
  }

  Widget _section(String title, Widget child) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: Theme.of(context).textTheme.labelLarge),
          const SizedBox(height: 6),
          child,
        ]),
      );

  @override
  Widget build(BuildContext context) {
    final city = widget.cities.where((c) => c.slug == f.city).firstOrNull;
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.9,
      builder: (context, scroll) => Column(
        children: [
          ListTile(
            title: const Text('Filters', style: TextStyle(fontWeight: FontWeight.bold)),
            trailing: TextButton(onPressed: () => Navigator.pop(context, SearchFilters()..listingType = f.listingType), child: const Text('Clear all')),
          ),
          Expanded(
            child: ListView(
              controller: scroll,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                if (city != null)
                  _section(
                    'Locality in ${city.name}',
                    DropdownButtonFormField<String?>(
                      initialValue: f.locality,
                      items: [
                        const DropdownMenuItem(value: null, child: Text('Any locality')),
                        for (final l in city.localities) DropdownMenuItem(value: l, child: Text(l)),
                      ],
                      onChanged: (v) => setState(() => f.locality = v),
                    ),
                  ),
                _section(
                  'Type',
                  Wrap(spacing: 6, children: [
                    for (final c in categoryLabel.entries)
                      FilterChip(
                        label: Text(c.value),
                        selected: f.categories.contains(c.key),
                        onSelected: (on) => setState(() => on ? f.categories.add(c.key) : f.categories.remove(c.key)),
                      ),
                  ]),
                ),
                _section(
                  'Budget (₹)',
                  Row(children: [
                    Expanded(child: TextField(controller: _min, keyboardType: TextInputType.number, decoration: const InputDecoration(hintText: 'Min'))),
                    const SizedBox(width: 8),
                    Expanded(child: TextField(controller: _max, keyboardType: TextInputType.number, decoration: const InputDecoration(hintText: 'Max'))),
                  ]),
                ),
                _section(
                  'For',
                  SegmentedButton<String?>(
                    segments: const [
                      ButtonSegment(value: null, label: Text('Anyone')),
                      ButtonSegment(value: 'male', label: Text('Boys')),
                      ButtonSegment(value: 'female', label: Text('Girls')),
                    ],
                    selected: {f.gender},
                    onSelectionChanged: (s) => setState(() => f.gender = s.first),
                  ),
                ),
                _section(
                  'BHK',
                  Wrap(spacing: 6, children: [
                    for (final b in [1, 2, 3, 4])
                      FilterChip(
                        label: Text(b == 4 ? '4+' : '$b'),
                        selected: f.bhk.contains(b),
                        onSelected: (on) => setState(() => on ? f.bhk.add(b) : f.bhk.remove(b)),
                      ),
                  ]),
                ),
                _section(
                  'Furnishing',
                  Wrap(spacing: 6, children: [
                    for (final e in {'fully': 'Furnished', 'semi': 'Semi', 'unfurnished': 'Unfurnished'}.entries)
                      ChoiceChip(
                        label: Text(e.value),
                        selected: f.furnishing == e.key,
                        onSelected: (on) => setState(() => f.furnishing = on ? e.key : null),
                      ),
                  ]),
                ),
                SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Food included'), value: f.foodIncluded, onChanged: (v) => setState(() => f.foodIncluded = v)),
                SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('No brokerage'), value: f.noBrokerage, onChanged: (v) => setState(() => f.noBrokerage = v)),
                SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Direct from owner'), value: f.ownerOnly, onChanged: (v) => setState(() => f.ownerOnly = v)),
                const SizedBox(height: 8),
                if (f.lat == null)
                  OutlinedButton.icon(onPressed: _nearMe, icon: const Icon(Icons.my_location), label: const Text('Near me'))
                else ...[
                  Text('Within ${f.radiusKm.round()} km of your location'),
                  Slider(min: 1, max: 20, divisions: 19, value: f.radiusKm, label: '${f.radiusKm.round()} km', onChanged: (v) => setState(() => f.radiusKm = v)),
                  TextButton(
                    onPressed: () => setState(() {
                      f.lat = null;
                      f.lng = null;
                      f.sort = 'newest';
                    }),
                    child: const Text('Remove location filter'),
                  ),
                ],
                if (_locationError != null) Text(_locationError!, style: const TextStyle(color: Colors.red)),
                _section(
                  'Sort by',
                  Wrap(spacing: 6, children: [
                    for (final e in {
                      'newest': 'Newest',
                      'price_asc': 'Price low → high',
                      'price_desc': 'Price high → low',
                      if (f.lat != null) 'distance': 'Nearest',
                    }.entries)
                      ChoiceChip(label: Text(e.value), selected: f.sort == e.key, onSelected: (_) => setState(() => f.sort = e.key)),
                  ]),
                ),
                const SizedBox(height: 80),
              ],
            ),
          ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () {
                    f.minPrice = int.tryParse(_min.text);
                    f.maxPrice = int.tryParse(_max.text);
                    Navigator.pop(context, f);
                  },
                  child: const Text('Show results'),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
