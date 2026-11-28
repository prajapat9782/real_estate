import 'package:cached_network_image/cached_network_image.dart';
import 'package:dio/dio.dart';
import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../utils/format.dart';

/// Add a new property (propertyId == null) or edit an existing one with its photos.
class PropertyFormScreen extends StatefulWidget {
  final String? propertyId;
  const PropertyFormScreen({super.key, this.propertyId});

  @override
  State<PropertyFormScreen> createState() => _PropertyFormScreenState();
}

class _PropertyFormScreenState extends State<PropertyFormScreen> {
  final _form = GlobalKey<FormState>();
  final _c = <String, TextEditingController>{
    for (final k in [
      'title', 'description', 'locality', 'address', 'landmarks', 'lat', 'lng', 'price', 'deposit',
      'brokerage', 'bhk', 'bathrooms', 'areaSqft', 'sharing', 'totalBeds', 'gateClosingTime', 'lockInMonths', 'noticePeriodDays',
    ])
      k: TextEditingController(),
  };
  String _listingType = 'rent';
  String _category = 'pg';
  String _city = 'kota';
  String _priceUnit = 'per_bed_month';
  String? _furnishing;
  String _gender = 'any';
  bool _food = false;
  bool _negotiable = false;
  Set<String> _amenities = {};
  String? _postedAs;

  Property? _existing;
  List<PropertyImage> _images = [];
  List<City> _cities = [];
  bool _loading = true;
  bool _saving = false;
  bool _uploading = false;

  ApiClient get _api => context.read<ApiClient>();
  bool get _isPg => _category == 'pg' || _category == 'hostel';
  bool get _isRent => _listingType == 'rent';

  @override
  void initState() {
    super.initState();
    _init();
  }

  @override
  void dispose() {
    for (final c in _c.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _init() async {
    try {
      final cities = await _api.get<List<dynamic>>('/meta/cities');
      _cities = cities.map((e) => City.fromJson(e as Map<String, dynamic>)).toList();
      if (widget.propertyId != null) {
        _fill(Property.fromJson(await _api.get<Map<String, dynamic>>('/properties/${widget.propertyId}')));
      }
    } on ApiException catch (e) {
      _toast(e.message);
    }
    if (mounted) setState(() => _loading = false);
  }

  void _fill(Property p) {
    _existing = p;
    _images = p.images;
    _listingType = p.listingType;
    _category = p.category;
    _city = p.city;
    _priceUnit = p.priceUnit;
    _furnishing = p.furnishing;
    _gender = p.genderPreference;
    _food = p.foodIncluded;
    _negotiable = p.priceNegotiable;
    _amenities = {...p.amenities};
    String s(Object? v) => v?.toString() ?? '';
    _c['title']!.text = p.title;
    _c['description']!.text = s(p.description);
    _c['locality']!.text = p.locality;
    _c['address']!.text = s(p.address);
    _c['landmarks']!.text = p.nearbyLandmarks.join(', ');
    _c['lat']!.text = s(p.lat);
    _c['lng']!.text = s(p.lng);
    _c['price']!.text = s(p.price);
    _c['deposit']!.text = s(p.deposit);
    _c['brokerage']!.text = s(p.brokerage);
    _c['bhk']!.text = s(p.bhk);
    _c['bathrooms']!.text = s(p.bathrooms);
    _c['areaSqft']!.text = s(p.areaSqft);
    _c['sharing']!.text = s(p.sharing);
    _c['totalBeds']!.text = s(p.totalBeds);
    _c['gateClosingTime']!.text = s(p.gateClosingTime);
    _c['lockInMonths']!.text = s(p.lockInMonths);
    _c['noticePeriodDays']!.text = s(p.noticePeriodDays);
  }

  Map<String, dynamic> _body() {
    int? n(String k) => int.tryParse(_c[k]!.text.trim());
    String? t(String k) => _c[k]!.text.trim().isEmpty ? null : _c[k]!.text.trim();
    final body = <String, dynamic>{
      'listingType': _listingType,
      'category': _category,
      'title': t('title'),
      'description': t('description'),
      'city': _city,
      'locality': t('locality'),
      'address': t('address'),
      'nearbyLandmarks': _c['landmarks']!.text.split(',').map((e) => e.trim()).where((e) => e.isNotEmpty).toList(),
      'lat': double.tryParse(_c['lat']!.text),
      'lng': double.tryParse(_c['lng']!.text),
      'price': n('price'),
      'priceUnit': _priceUnit,
      'deposit': n('deposit'),
      'brokerage': n('brokerage'),
      'priceNegotiable': _negotiable,
      'bhk': _isPg ? null : n('bhk'),
      'bathrooms': n('bathrooms'),
      'areaSqft': n('areaSqft'),
      'furnishing': _furnishing,
      'amenities': _amenities.toList(),
      if (_isRent) ...{
        'genderPreference': _gender,
        'lockInMonths': n('lockInMonths'),
        'noticePeriodDays': n('noticePeriodDays'),
      },
      if (_isPg) ...{
        'foodIncluded': _food,
        'sharing': n('sharing'),
        'totalBeds': n('totalBeds'),
        'gateClosingTime': t('gateClosingTime'),
      },
    };
    body.removeWhere((_, v) => v == null);
    return body;
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _saving = true);
    try {
      final body = _body();
      if (_existing == null) {
        final roles = context.read<AuthState>().user!.mySellerRoles;
        if (roles.length > 1) body['postedAs'] = _postedAs ?? roles.first;
        final created = Property.fromJson(await _api.post<Map<String, dynamic>>('/properties', body));
        setState(() => _fill(created));
        _toast('Saved. Now add photos. Our team will review your listing.');
      } else {
        final updated = Property.fromJson(await _api.patch<Map<String, dynamic>>('/properties/${_existing!.id}', body));
        setState(() => _fill(updated));
        _toast(updated.status == 'pending' ? 'Saved. Sent for review.' : 'Saved');
      }
    } on ApiException catch (e) {
      _toast(e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _addPhotos() async {
    final picked = await ImagePicker().pickMultiImage(limit: 10);
    if (picked.isEmpty || _existing == null) return;
    setState(() => _uploading = true);
    try {
      final form = FormData();
      for (final x in picked) {
        // Compress on the phone first: faster upload on mobile data. Server also strips EXIF/GPS.
        final bytes = await FlutterImageCompress.compressWithFile(x.path, minWidth: 1600, minHeight: 1600, quality: 80, keepExif: false);
        form.files.add(MapEntry('images', MultipartFile.fromBytes(bytes ?? await x.readAsBytes(), filename: 'photo.jpg', contentType: DioMediaType('image', 'jpeg'))));
      }
      final res = await _api.post<List<dynamic>>('/properties/${_existing!.id}/images', form);
      setState(() => _images = res.map((e) => PropertyImage.fromJson(e as Map<String, dynamic>)).toList());
    } on ApiException catch (e) {
      _toast(e.message);
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _deletePhoto(PropertyImage img) async {
    await _api.delete<void>('/properties/${_existing!.id}/images/${img.id}');
    setState(() => _images = _images.where((i) => i.id != img.id).toList());
  }

  Future<void> _useMyLocation() async {
    var perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
    if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) return _toast('Location permission needed');
    final pos = await Geolocator.getCurrentPosition();
    setState(() {
      _c['lat']!.text = pos.latitude.toStringAsFixed(6);
      _c['lng']!.text = pos.longitude.toStringAsFixed(6);
    });
  }

  void _toast(String m) {
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(m)));
  }

  Widget _text(String k, String label, {bool required = false, bool number = false, int maxLines = 1, String? hint}) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: TextFormField(
          controller: _c[k],
          maxLines: maxLines,
          keyboardType: number ? const TextInputType.numberWithOptions(decimal: true, signed: true) : null,
          decoration: InputDecoration(labelText: label, hintText: hint),
          validator: required ? (v) => (v == null || v.trim().isEmpty) ? 'Required' : null : null,
        ),
      );

  Widget _row(List<Widget> children) => Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [for (final (i, w) in children.indexed) ...[if (i > 0) const SizedBox(width: 8), Expanded(child: w)]],
      );

  Widget _dropdown<T>(String label, T value, Map<T, String> options, void Function(T) onChanged) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: DropdownButtonFormField<T>(
          initialValue: value,
          decoration: InputDecoration(labelText: label),
          items: options.entries.map((e) => DropdownMenuItem(value: e.key, child: Text(e.value))).toList(),
          onChanged: (v) => setState(() => onChanged(v as T)),
        ),
      );

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    final city = _cities.where((c) => c.slug == _city).firstOrNull;
    final roles = context.watch<AuthState>().user?.mySellerRoles ?? const [];

    return Scaffold(
      appBar: AppBar(title: Text(_existing == null ? 'Add property' : 'Listing #${_existing!.listingNo}')),
      body: Form(
        key: _form,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (_existing != null) ...[
              if (_existing!.status == 'rejected' && _existing!.rejectionReason != null)
                Card(color: Colors.red.shade50, child: Padding(padding: const EdgeInsets.all(12), child: Text('Admin note: ${_existing!.rejectionReason}'))),
              Row(children: [
                Text('Photos (${_images.length}/15)', style: Theme.of(context).textTheme.titleMedium),
                const Spacer(),
                FilledButton.tonalIcon(
                  onPressed: _uploading ? null : _addPhotos,
                  icon: const Icon(Icons.add_a_photo),
                  label: Text(_uploading ? 'Uploading…' : 'Add photos'),
                ),
              ]),
              const SizedBox(height: 8),
              SizedBox(
                height: 90,
                child: ListView(scrollDirection: Axis.horizontal, children: [
                  for (final img in _images)
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: Stack(children: [
                        ClipRRect(borderRadius: BorderRadius.circular(8), child: CachedNetworkImage(imageUrl: img.thumbUrl, width: 120, height: 90, fit: BoxFit.cover)),
                        Positioned(
                          right: 0,
                          top: 0,
                          child: IconButton(iconSize: 18, style: IconButton.styleFrom(backgroundColor: Colors.black54), color: Colors.white, onPressed: () => _deletePhoto(img), icon: const Icon(Icons.close)),
                        ),
                      ]),
                    ),
                ]),
              ),
              const Text('Real photos of rooms, bathroom and building front get approved faster. First photo is the cover.', style: TextStyle(fontSize: 12, color: Colors.grey)),
              const Divider(height: 32),
            ],
            if (_existing == null && roles.length > 1)
              _dropdown<String>('Posting as', _postedAs ?? roles.first, {for (final r in roles) r: sellerLabel[r] ?? r}, (v) => _postedAs = v),
            _row([
              _dropdown<String>('Rent or sell', _listingType, const {'rent': 'Rent', 'sale': 'Sell'}, (v) {
                _listingType = v;
                _priceUnit = v == 'sale' ? 'total' : (_isPg ? 'per_bed_month' : 'per_month');
              }),
              _dropdown<String>('Type', _category, categoryLabel, (v) {
                _category = v;
                if (_isPg) _priceUnit = 'per_bed_month';
              }),
            ]),
            _text('title', 'Title', required: true, hint: 'e.g. Boys PG near coaching, 2 sharing with food'),
            _text('description', 'Description', maxLines: 4),
            _dropdown<String>('City', _city, {for (final c in _cities) c.slug: c.name}, (v) => _city = v),
            Autocomplete<String>(
              initialValue: TextEditingValue(text: _c['locality']!.text),
              optionsBuilder: (v) => (city?.localities ?? const <String>[]).where((l) => l.toLowerCase().contains(v.text.toLowerCase())),
              onSelected: (v) => _c['locality']!.text = v,
              fieldViewBuilder: (context, controller, focus, _) => Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: TextFormField(
                  controller: controller,
                  focusNode: focus,
                  decoration: const InputDecoration(labelText: 'Locality'),
                  onChanged: (v) => _c['locality']!.text = v,
                  validator: (v) => (v == null || v.trim().length < 2) ? 'Required' : null,
                ),
              ),
            ),
            _text('address', 'Address (optional)'),
            _text('landmarks', 'Nearby landmarks (comma separated)'),
            _row([_text('lat', 'Latitude', required: true, number: true), _text('lng', 'Longitude', required: true, number: true)]),
            OutlinedButton.icon(onPressed: _useMyLocation, icon: const Icon(Icons.my_location), label: const Text('Use my current location')),
            const Divider(height: 32),
            _row([
              _text('price', 'Price (₹)', required: true, number: true),
              _dropdown<String>('Price is', _priceUnit, const {'per_month': 'per month', 'per_bed_month': 'per bed / month', 'total': 'total'}, (v) => _priceUnit = v),
            ]),
            _row([_text('deposit', 'Deposit (₹)', number: true), _text('brokerage', 'Brokerage (₹, 0 = none)', number: true)]),
            SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Price negotiable'), value: _negotiable, onChanged: (v) => setState(() => _negotiable = v)),
            const Divider(height: 32),
            _row([
              if (!_isPg) _text('bhk', 'BHK', number: true),
              _text('bathrooms', 'Bathrooms', number: true),
              _text('areaSqft', 'Area (sq ft)', number: true),
            ]),
            _dropdown<String?>('Furnishing', _furnishing, const {null: 'Select', 'fully': 'Fully furnished', 'semi': 'Semi-furnished', 'unfurnished': 'Unfurnished'}, (v) => _furnishing = v),
            if (_isRent) ...[
              _dropdown<String>('For', _gender, const {'any': 'Anyone', 'male': 'Boys / Men', 'female': 'Girls / Women'}, (v) => _gender = v),
              _row([_text('lockInMonths', 'Lock-in (months)', number: true), _text('noticePeriodDays', 'Notice (days)', number: true)]),
            ],
            if (_isPg) ...[
              _row([_text('sharing', 'Persons per room', number: true), _text('totalBeds', 'Total beds', number: true)]),
              _text('gateClosingTime', 'Gate closes at (HH:MM)', hint: '22:00'),
              SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Food included'), value: _food, onChanged: (v) => setState(() => _food = v)),
            ],
            const SizedBox(height: 8),
            Text('Amenities', style: Theme.of(context).textTheme.titleSmall),
            Wrap(spacing: 6, children: [
              for (final a in amenityLabel.entries)
                FilterChip(
                  label: Text(a.value),
                  selected: _amenities.contains(a.key),
                  onSelected: (on) => setState(() => on ? _amenities.add(a.key) : _amenities.remove(a.key)),
                ),
            ]),
            const SizedBox(height: 100),
          ],
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: FilledButton(
            onPressed: _saving ? null : _save,
            child: Text(_saving ? 'Saving…' : (_existing == null ? 'Save & add photos' : 'Save changes')),
          ),
        ),
      ),
    );
  }
}
