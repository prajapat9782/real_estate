import 'package:cached_network_image/cached_network_image.dart';
import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../dialogs/dialogs.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../state/data.dart';
import '../state/prefs.dart';
import '../theme.dart';
import '../utils/format.dart';
import '../widgets/area_demand.dart';
import '../widgets/ui.dart';
import 'map_picker.dart';
import '../i18n/i18n.dart';

// ================================================================ 6 · My listings

class MyListingsScreen extends StatefulWidget {
  const MyListingsScreen({super.key});
  @override
  State<MyListingsScreen> createState() => _MyListingsScreenState();
}

class _MyListingsScreenState extends State<MyListingsScreen> {
  List<Property>? _items;
  String? _error;
  String _tab = 'all';

  @override
  void initState() {
    super.initState();
    if (context.read<AuthState>().user?.isSeller ?? false) _load();
  }

  Future<void> _load() async {
    try {
      final res = Paginated.fromJson(await context.read<ApiClient>().get<Map<String, dynamic>>('/properties/mine', query: {'limit': 50}), Property.fromJson);
      setState(() {
        _items = res.items;
        _error = null;
      });
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    }
  }

  Future<void> _status(Property p, String status) async {
    try {
      await context.read<ApiClient>().patch<void>('/properties/${p.id}/status', {'status': status});
      if (mounted) showToast(context, status == 'paused' ? 'Paused. Buyers can’t see it now.' : 'Live again');
      _load();
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    }
  }

  Future<void> _delete(Property p) async {
    final ok = await showAppDialog<bool>(
      context,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(22, 28, 22, 20),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const IconBadge.red(Icons.delete_outline_rounded),
          const SizedBox(height: 18),
          Text('Delete this listing?'.tr, style: AppText.display(22)),
          const SizedBox(height: 6),
          Text('{title} and its photos, views and enquiries will be removed for good.'.trf({'title': p.title}), textAlign: TextAlign.center, style: AppText.body(14, color: AppColors.grey, height: 1.5)),
          const SizedBox(height: 18),
          Row(children: [
            Expanded(child: PrimaryButton('Keep it', height: 50, onPressed: () => Navigator.of(ctx).pop(false))),
            const SizedBox(width: 10),
            Expanded(child: SecondaryButton('Delete', color: AppColors.red, height: 50, onPressed: () => Navigator.of(ctx).pop(true))),
          ]),
        ]),
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await context.read<ApiClient>().delete<void>('/properties/${p.id}');
      _load();
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthState>().user;
    if (user == null) return const SizedBox.shrink();
    if (!user.isSeller) return _BecomeSeller(onDone: _load);

    final items = _items;
    int sum(int? Function(Property) f) => items?.fold<int>(0, (a, p) => a + (f(p) ?? 0)) ?? 0;
    bool inTab(Property p) => switch (_tab) {
          'live' => p.status == 'active',
          'review' => p.status == 'pending' || p.status == 'rejected',
          'off' => p.status == 'paused' || p.status == 'rented' || p.status == 'sold',
          _ => true,
        };
    final shown = items?.where(inTab).toList();
    int count(String t) => items?.where((p) => switch (t) {
              'live' => p.status == 'active',
              'review' => p.status == 'pending' || p.status == 'rejected',
              _ => p.status == 'paused' || p.status == 'rented' || p.status == 'sold',
            }).length ??
        0;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          color: AppColors.teal,
          onRefresh: _load,
          child: ListView(padding: const EdgeInsets.fromLTRB(16, 20, 16, 24), children: [
            Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('My listings'.tr, style: AppText.display(28)),
                  Text(
                    '${user.mySellerRoles.map((r) => sellerLabel[r]).join(', ')}${user.isSellerVerified ? ' · ${'Verified'.tr}' : ''}',
                    style: AppText.body(13, color: AppColors.grey),
                  ),
                ]),
              ),
              PrimaryButton('Add', icon: Icons.add_rounded, height: 44, onPressed: () async {
                await context.push('/seller/new');
                _load();
              }),
            ]),
            const SizedBox(height: 18),
            Row(children: [
              Expanded(child: _StatTile(value: sum((p) => p.viewsCount), label: 'Views'.tr, bg: AppColors.tealTint, fg: AppColors.tealDark)),
              const SizedBox(width: 8),
              Expanded(child: _StatTile(value: sum((p) => p.savesCount), label: 'Saves'.tr, bg: AppColors.fill, fg: AppColors.midnight)),
              const SizedBox(width: 8),
              Expanded(child: _StatTile(value: sum((p) => p.enquiriesCount), label: 'Enquiries'.tr, bg: AppColors.saffronTint, fg: AppColors.saffronText)),
            ]),
            const SizedBox(height: 6),
            Text('All listings · all time'.tr, style: AppText.body(12, color: AppColors.grey)),
            const SizedBox(height: 14),
            const AreaDemandCard(),
            const SizedBox(height: 14),
            Container(
              decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: AppColors.line))),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(children: [
                  for (final (id, label) in [('all', '${'All'.tr} · ${items?.length ?? 0}'), ('live', '${'Live'.tr} · ${count('live')}'), ('review', '${'In review'.tr} · ${count('review')}'), ('off', '${'Off'.tr} · ${count('off')}')])
                    InkWell(
                      onTap: () => setState(() => _tab = id),
                      child: Container(
                        height: 44,
                        margin: const EdgeInsets.only(right: 20),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(border: Border(bottom: BorderSide(color: _tab == id ? AppColors.teal : Colors.transparent, width: 2))),
                        child: Text(label, style: AppText.body(14, weight: FontWeight.w600, color: _tab == id ? AppColors.midnight : AppColors.grey)),
                      ),
                    ),
                ]),
              ),
            ),
            const SizedBox(height: 14),
            if (_error != null)
              StateView(message: _error!, onRetry: _load)
            else if (shown == null)
              const Padding(padding: EdgeInsets.all(40), child: Center(child: CircularProgressIndicator(color: AppColors.teal)))
            else if (shown.isEmpty)
              StateView(
                message: items!.isEmpty ? 'No listings yet. Add your first property, it takes about 5 minutes.' : 'Nothing in this tab.',
                icon: Icons.home_work_outlined,
                onRetry: items.isEmpty ? () => context.push('/seller/new').then((_) => _load()) : null,
                retryLabel: 'Add property',
              )
            else
              for (final p in shown)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: _ListingRow(
                    p: p,
                    onEdit: () => context.push('/seller/${p.id}/edit').then((_) => _load()),
                    onPhotos: () => context.push('/seller/${p.id}/edit?step=1').then((_) => _load()),
                    onPause: () => _status(p, 'paused'),
                    onLive: () => _status(p, 'active'),
                    onRented: () async {
                      if (await showMarkRentedSheet(context, p)) _load();
                    },
                    onDelete: () => _delete(p),
                  ),
                ),
          ]),
        ),
      ),
    );
  }
}

class _StatTile extends StatelessWidget {
  final int value;
  final String label;
  final Color bg;
  final Color fg;
  const _StatTile({required this.value, required this.label, required this.bg, required this.fg});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(14)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('$value', style: AppText.display(22, color: fg)),
          Text(label.tr, style: AppText.body(12, weight: FontWeight.w500, color: fg)),
        ]),
      );
}

class _ListingRow extends StatelessWidget {
  final Property p;
  final VoidCallback onEdit, onPhotos, onPause, onLive, onRented, onDelete;
  const _ListingRow({required this.p, required this.onEdit, required this.onPhotos, required this.onPause, required this.onLive, required this.onRented, required this.onDelete});

  @override
  Widget build(BuildContext context) {
    final status = switch (p.status) {
      'active' => const Pill.green('Live', size: 11),
      'pending' => const Pill.saffronTint('In review', size: 11),
      'rejected' => const Pill('Needs changes', bg: AppColors.redTint, fg: AppColors.red, size: 11),
      'paused' => const Pill('Paused', size: 11),
      'rented' => const Pill('Rented', size: 11),
      'sold' => const Pill('Sold', size: 11),
      _ => Pill(p.status ?? '', size: 11),
    };
    final (String label, VoidCallback act)? main = switch (p.status) {
      'active' => ('Pause', onPause),
      'pending' => ('Add photos', onPhotos),
      'rejected' => ('Fix & resend', onEdit),
      'paused' => ('Make live', onLive),
      'rented' || 'sold' => p.approvedAt != null ? ('Make live', onLive) : null,
      _ => null,
    };
    final statLine = p.status == 'pending' ? 'Usually approved within a day'.tr : '{views} views · {enquiries} enquiries'.trf({'views': p.viewsCount ?? 0, 'enquiries': p.enquiriesCount ?? 0});
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: () => context.push('/property/${p.id}'),
          child: Row(children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: SizedBox(
                width: 72,
                height: 72,
                child: p.images.isNotEmpty ? CachedNetworkImage(imageUrl: p.images.first.thumbUrl, fit: BoxFit.cover) : PhotoPlaceholder(seed: p.listingNo, iconSize: 28),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [status, const SizedBox(width: 6), Text('#${p.listingNo}', style: AppText.body(12, color: AppColors.greyMid))]),
                const SizedBox(height: 4),
                Text(p.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(15, weight: FontWeight.w600)),
                Text('${p.locality} · ${formatPrice(p.price)}${shortSuffix(p.priceUnit)}', style: AppText.body(13, color: AppColors.grey)),
              ]),
            ),
            PopupMenuButton<String>(
              tooltip: 'More'.tr,
              icon: const Icon(Icons.more_vert_rounded, color: AppColors.grey),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              onSelected: (v) => switch (v) { 'edit' => onEdit(), 'rented' => onRented(), 'delete' => onDelete(), _ => null },
              itemBuilder: (_) => [
                PopupMenuItem(value: 'edit', child: Text('Edit'.tr)),
                if (p.status == 'active' || p.status == 'paused') PopupMenuItem(value: 'rented', child: Text((p.listingType == 'rent' ? 'Mark rented' : 'Mark sold').tr)),
                PopupMenuItem(value: 'delete', child: Text('Delete'.tr, style: TextStyle(color: AppColors.red))),
              ],
            ),
          ]),
        ),
        if (p.status == 'rejected' && p.rejectionReason != null) ...[
          const SizedBox(height: 10),
          InfoBox('Admin note: ${p.rejectionReason}', icon: Icons.info_outline_rounded, warning: true),
        ],
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.only(top: 10),
          decoration: const BoxDecoration(border: Border(top: BorderSide(color: AppColors.hairline))),
          child: Row(children: [
            Expanded(child: Text(statLine, style: AppText.body(12, color: AppColors.grey))),
            if (main != null) SecondaryButton(main.$1, height: 36, onPressed: main.$2),
            if (p.status == 'active') ...[const SizedBox(width: 4), QuietButton(p.listingType == 'rent' ? 'Rented' : 'Sold', onPressed: onRented)],
            if (p.status != 'active') ...[const SizedBox(width: 4), QuietButton('Edit', onPressed: onEdit)],
          ]),
        ),
      ]),
    );
  }
}

class _BecomeSeller extends StatelessWidget {
  final VoidCallback onDone;
  const _BecomeSeller({required this.onDone});

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: ListView(padding: const EdgeInsets.fromLTRB(20, 24, 20, 24), children: [
            const IconBadge(Icons.add_home_outlined),
            const SizedBox(height: 22),
            ScreenTitle('List your property', subtitle: 'Reach students and working people moving to your city. Tell us who you are to start.'.tr),
            const SizedBox(height: 20),
            for (final (id, title, sub) in const [
              ('owner', 'Owner', 'I own the flat, house or room'),
              ('pg_owner', 'PG / Hostel owner', 'I run a PG or hostel'),
              ('broker', 'Broker / Agent', 'I list properties for others'),
              ('builder', 'Builder', 'I sell units in my project'),
            ])
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: OptionTile(
                  title: title,
                  subtitle: sub,
                  selected: false,
                  action: true,
                  onTap: () async {
                    try {
                      await context.read<AuthState>().becomeSeller(id);
                      onDone();
                    } on ApiException catch (e) {
                      if (context.mounted) showToast(context, e.message);
                    }
                  },
                ),
              ),
            const SizedBox(height: 8),
            const InfoBox('Our team checks every listing before buyers can see it.'),
          ]),
        ),
      );
}

// ================================================================ 7, 10, 11, 12 · Add / edit property (4 steps)

class _NewPhoto {
  final Uint8List bytes;
  _NewPhoto(this.bytes);
}

class AddPropertyFlow extends StatefulWidget {
  final String? propertyId;
  final int startStep;
  /// From an "N people are looking" message: city, locality, listingType, category, gender, food.
  final Map<String, String> prefill;
  const AddPropertyFlow({super.key, this.propertyId, this.startStep = 0, this.prefill = const {}});
  @override
  State<AddPropertyFlow> createState() => _AddPropertyFlowState();
}

class _AddPropertyFlowState extends State<AddPropertyFlow> {
  late int _step = widget.startStep;
  bool _loading = true;
  bool _submitting = false;
  Property? _existing;

  // Step 1 · details
  String _listingType = 'rent';
  String _category = 'pg';
  String? _postedAs;
  final _title = TextEditingController();
  final _description = TextEditingController();
  late String _city = context.read<PrefsState>().city;
  final _locality = TextEditingController();
  final _address = TextEditingController();
  LatLng? _point;

  // Step 2 · photos
  List<PropertyImage> _existingPhotos = [];
  final List<_NewPhoto> _newPhotos = [];

  // Step 3 · price & rules
  final _price = TextEditingController();
  final _deposit = TextEditingController();
  final _brokerage = TextEditingController();
  int _sharing = 2;
  int _bhk = 1;
  String _gender = 'any';
  bool _food = true;
  bool _negotiable = false;
  String? _furnishing = 'semi';
  final Set<String> _amenities = {};
  // seller's words
  final List<String> _tags = [];
  final _tagInput = TextEditingController();
  List<String> _tagIdeas = const [];
  String? _tagIdeasCity;
  final Set<String> _requirements = {};
  final _reqNote = TextEditingController();

  bool get _isPg => _category == 'pg' || _category == 'hostel';
  bool get _isRent => _listingType == 'rent';
  bool get _isEdit => widget.propertyId != null;
  bool get _isBroker => (_postedAs ?? context.read<AuthState>().user?.mySellerRoles.firstOrNull) == 'broker';

  @override
  void initState() {
    super.initState();
    _init();
  }

  @override
  void dispose() {
    for (final c in [_title, _description, _locality, _address, _price, _deposit, _brokerage, _tagInput, _reqNote]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _init() async {
    if (_isEdit) {
      try {
        final p = Property.fromJson(await context.read<ApiClient>().get<Map<String, dynamic>>('/properties/${widget.propertyId}'));
        _existing = p;
        _listingType = p.listingType;
        _category = p.category;
        _title.text = p.title;
        _description.text = p.description ?? '';
        _city = p.city;
        _locality.text = p.locality;
        _address.text = p.address ?? '';
        _point = LatLng(p.lat, p.lng);
        _existingPhotos = p.images;
        _price.text = '${p.price}';
        _deposit.text = p.deposit > 0 ? '${p.deposit}' : '';
        _brokerage.text = p.brokerage > 0 ? '${p.brokerage}' : '';
        _sharing = p.sharing ?? 2;
        _bhk = p.bhk ?? 1;
        _gender = p.genderPreference;
        _food = p.foodIncluded;
        _negotiable = p.priceNegotiable;
        _furnishing = p.furnishing;
        _amenities.addAll(p.amenities);
        _tags.addAll(p.tags);
        _requirements.addAll(p.requirements);
        _reqNote.text = p.requirementsNote ?? '';
      } on ApiException catch (e) {
        if (mounted) showToast(context, e.message);
      }
    }
    if (!_isEdit && widget.prefill.isNotEmpty) {
      final f = widget.prefill;
      if (f['city'] != null) _city = f['city']!;
      if (f['locality'] != null) _locality.text = f['locality']!;
      if (f['listingType'] == 'rent' || f['listingType'] == 'sale') _listingType = f['listingType']!;
      if (const ['pg', 'hostel', 'room', 'flat', 'house', 'plot'].contains(f['category'])) _category = f['category']!;
      if (f['gender'] == 'male' || f['gender'] == 'female') _gender = f['gender']!;
      if (f['food'] == 'true') _food = true;
    }
    if (mounted) setState(() => _loading = false);
  }

  // ---------------------------------------------------------------- navigation

  String? _validate(int step) {
    if (step == 0) {
      if (_title.text.trim().length < 10) return 'Add a title of at least 10 letters'.tr;
      if (_locality.text.trim().length < 2) return 'Add the locality'.tr;
      if (_point == null) return 'Pin the exact location'.tr;
    }
    if (step == 1 && _existingPhotos.length + _newPhotos.length == 0) return 'Add at least one photo'.tr;
    if (step == 2 && (int.tryParse(_price.text) ?? 0) <= 0) return 'Add the price'.tr;
    return null;
  }

  void _next() {
    final err = _validate(_step);
    if (err != null) return showToast(context, err);
    setState(() => _step++);
  }

  void _back() {
    if (_step == 0) {
      context.pop();
    } else {
      setState(() => _step--);
    }
  }

  // ---------------------------------------------------------------- actions

  Future<void> _pickLocation({required bool current}) async {
    if (current) {
      final pos = await askLocation(context);
      if (pos != null) setState(() => _point = LatLng(pos.latitude, pos.longitude));
      return;
    }
    final city = context.read<AppData>().city(_city);
    final start = _point ?? (city != null ? LatLng(city.lat, city.lng) : const LatLng(25.2138, 75.8648));
    final res = await pickOnMap(context, initial: start, title: 'Move the map so the pin is on your building'.tr);
    if (res != null) setState(() => _point = res);
  }

  Future<void> _addPhotos() async {
    final picked = await ImagePicker().pickMultiImage(limit: 10);
    for (final x in picked) {
      if (_existingPhotos.length + _newPhotos.length >= 15) break;
      // Shrink on the phone first: faster upload on mobile data. The server also strips GPS/EXIF.
      final bytes = await FlutterImageCompress.compressWithFile(x.path, minWidth: 1600, minHeight: 1600, quality: 80, keepExif: false) ?? await x.readAsBytes();
      _newPhotos.add(_NewPhoto(bytes));
    }
    if (mounted) setState(() {});
  }

  Future<void> _removeExisting(PropertyImage img) async {
    try {
      await context.read<ApiClient>().delete<void>('/properties/${widget.propertyId}/images/${img.id}');
      setState(() => _existingPhotos.remove(img));
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    }
  }

  Map<String, dynamic> _body() {
    int? n(TextEditingController c) => int.tryParse(c.text.trim());
    final body = <String, dynamic>{
      'listingType': _listingType,
      'category': _category,
      'title': _title.text.trim(),
      if (_description.text.trim().isNotEmpty) 'description': _description.text.trim(),
      'city': _city,
      'locality': _locality.text.trim(),
      if (_address.text.trim().isNotEmpty) 'address': _address.text.trim(),
      'lat': _point!.latitude,
      'lng': _point!.longitude,
      'price': n(_price),
      'priceUnit': !_isRent ? 'total' : (_isPg ? 'per_bed_month' : 'per_month'),
      'deposit': n(_deposit) ?? 0,
      'brokerage': _isBroker ? (n(_brokerage) ?? 0) : 0,
      'priceNegotiable': _negotiable,
      if (_furnishing != null) 'furnishing': _furnishing,
      'amenities': _amenities.toList(),
      'tags': _tags,
      'requirements': _requirements.toList(),
      'requirementsNote': _reqNote.text.trim(),
      if (!_isPg && _category != 'plot') 'bhk': _bhk,
      if (_isRent) 'genderPreference': _gender,
      if (_isPg) ...{'sharing': _sharing, 'foodIncluded': _food},
    };
    if (!_isEdit) {
      final roles = context.read<AuthState>().user?.mySellerRoles ?? [];
      if (roles.length > 1) body['postedAs'] = _postedAs ?? roles.first;
    }
    return body;
  }

  Future<void> _submit() async {
    setState(() => _submitting = true);
    final api = context.read<ApiClient>();
    try {
      final saved = _isEdit
          ? Property.fromJson(await api.patch<Map<String, dynamic>>('/properties/${widget.propertyId}', _body()))
          : Property.fromJson(await api.post<Map<String, dynamic>>('/properties', _body()));
      for (var i = 0; i < _newPhotos.length; i += 10) {
        final form = FormData();
        for (final ph in _newPhotos.skip(i).take(10)) {
          form.files.add(MapEntry('images', MultipartFile.fromBytes(ph.bytes, filename: 'photo.jpg', contentType: DioMediaType('image', 'jpeg'))));
        }
        await api.post<List<dynamic>>('/properties/${saved.id}/images', form);
      }
      if (!mounted) return;
      await showSubmittedDialog(context, isEdit: _isEdit);
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  // ---------------------------------------------------------------- UI

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Scaffold(body: Center(child: CircularProgressIndicator(color: AppColors.teal)));
    final titles = ['What are you listing?', 'Add photos', 'Price and rules', 'Looks good?'];
    final subs = [null, 'Listings with 5 or more real photos get approved faster and get more calls.', null, 'This is how buyers will see your listing.'];
    final cta = ['Continue to photos', 'Continue to price', 'Review listing', _isEdit ? 'Save & send for review' : 'Submit for review'];

    return PopScope(
      canPop: _step == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: Scaffold(
        body: SafeArea(
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 8, 20, 0),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(children: [
                  BackArrow(icon: _step == 0 ? Icons.close_rounded : Icons.arrow_back_ios_new_rounded, onPressed: _back),
                  Expanded(child: Text('Step {n} of 4'.trf({'n': _step + 1}), textAlign: TextAlign.center, style: AppText.body(13, weight: FontWeight.w600, color: AppColors.grey))),
                  const SizedBox(width: 44),
                ]),
                Padding(padding: const EdgeInsets.only(left: 12), child: StepBar(step: _step + 1)),
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 18, 0, 0),
                  child: ScreenTitle(_isEdit && _step == 0 ? 'Edit listing #${_existing?.listingNo ?? ''}' : titles[_step], size: 26, subtitle: subs[_step]),
                ),
              ]),
            ),
            Expanded(
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 200),
                child: KeyedSubtree(
                  key: ValueKey(_step),
                  child: ListView(padding: const EdgeInsets.fromLTRB(20, 18, 20, 20), children: switch (_step) {
                    0 => _details(),
                    1 => _photos(),
                    2 => _priceStep(),
                    _ => _review(),
                  }),
                ),
              ),
            ),
            Container(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
              decoration: const BoxDecoration(border: Border(top: BorderSide(color: AppColors.hairline))),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Row(children: [
                  if (_step > 0) ...[SecondaryButton('Back', onPressed: _back), const SizedBox(width: 10)],
                  Expanded(
                    child: PrimaryButton(cta[_step], trailingIcon: _step == 3 ? Icons.arrow_forward_rounded : null, busy: _submitting, onPressed: _step == 3 ? _submit : _next),
                  ),
                ]),
                if (_step == 3) ...[const SizedBox(height: 8), Text('Our team checks it before it goes live.'.tr, style: AppText.body(12, color: AppColors.grey))],
              ]),
            ),
          ]),
        ),
      ),
    );
  }

  List<Widget> _details() {
    final roles = context.read<AuthState>().user?.mySellerRoles ?? const [];
    final cities = context.watch<AppData>().cities;
    final localities = cities.where((c) => c.slug == _city).firstOrNull?.localities ?? const <String>[];
    const types = [('pg', 'PG', 'per bed'), ('hostel', 'Hostel', 'per bed'), ('room', 'Room', 'single room'), ('flat', 'Flat', '1–4 BHK'), ('house', 'House', 'independent'), ('plot', 'Plot', 'land')];
    return [
      if (!_isEdit && roles.length > 1) ...[
        const FieldLabel('Posting as'),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final r in roles) SelectChip(sellerLabel[r] ?? r, selected: (_postedAs ?? roles.first) == r, onTap: () => setState(() => _postedAs = r)),
        ]),
        const SizedBox(height: 18),
      ],
      SegmentedTabs<String>(options: const [('rent', 'Rent it out'), ('sale', 'Sell it')], value: _listingType, onChanged: (v) => setState(() => _listingType = v)),
      const SizedBox(height: 20),
      const FieldLabel('Property type'),
      GridView.count(
        crossAxisCount: 3,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 8,
        crossAxisSpacing: 8,
        childAspectRatio: 1.6,
        children: [
          for (final (id, label, sub) in types)
            Material(
              color: _category == id ? AppColors.tealTint : Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: BorderSide(color: _category == id ? AppColors.teal : AppColors.border, width: _category == id ? 2 : 1)),
              child: InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: () => setState(() => _category = id),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [
                    Text(label.tr, style: AppText.body(14, weight: FontWeight.w600)),
                    Text(sub.tr, style: AppText.body(11, color: _category == id ? AppColors.tealDark : AppColors.grey)),
                  ]),
                ),
              ),
            ),
        ],
      ),
      const SizedBox(height: 20),
      const FieldLabel('Title'),
      TextField(controller: _title, maxLength: 150, textCapitalization: TextCapitalization.sentences, decoration: InputDecoration(hintText: 'e.g. Boys PG · 2 sharing with food'.tr, counterText: '')),
      const SizedBox(height: 16),
      const FieldLabel('City'),
      Wrap(spacing: 8, runSpacing: 8, children: [for (final c in cities) SelectChip(c.name, selected: _city == c.slug, onTap: () => setState(() => _city = c.slug))]),
      const SizedBox(height: 16),
      const FieldLabel('Locality'),
      Autocomplete<String>(
        initialValue: TextEditingValue(text: _locality.text),
        optionsBuilder: (v) => localities.where((l) => l.toLowerCase().contains(v.text.toLowerCase())),
        onSelected: (v) => _locality.text = v,
        fieldViewBuilder: (context, controller, focus, _) => TextField(
          controller: controller,
          focusNode: focus,
          textCapitalization: TextCapitalization.words,
          decoration: InputDecoration(hintText: 'e.g. Talwandi'.tr),
          onChanged: (v) => _locality.text = v,
        ),
      ),
      const SizedBox(height: 16),
      const FieldLabel('Address', optional: 'optional'),
      TextField(controller: _address, decoration: InputDecoration(hintText: 'Building, street'.tr)),
      const SizedBox(height: 16),
      Material(
        color: _point != null ? AppColors.tealTint : AppColors.tealSoft,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: BorderSide(color: AppColors.teal, width: _point != null ? 2 : 1.5)),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: () => _pickLocation(current: false),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(color: AppColors.teal, borderRadius: BorderRadius.circular(12)),
                child: Icon(_point != null ? Icons.check_rounded : Icons.place_outlined, color: Colors.white, size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text((_point != null ? 'Location pinned' : 'Pin the exact location').tr, style: AppText.body(14, weight: FontWeight.w600)),
                  Text((_point != null ? 'Tap to move the pin' : 'Move a pin on the map').tr, style: AppText.body(12, color: AppColors.tealDark)),
                ]),
              ),
              IconButton(tooltip: 'Use my current location'.tr, onPressed: () => _pickLocation(current: true), icon: const Icon(Icons.my_location_rounded, color: AppColors.teal)),
            ]),
          ),
        ),
      ),
      const SizedBox(height: 16),
      const FieldLabel('Description', optional: 'optional'),
      TextField(controller: _description, maxLines: 4, textCapitalization: TextCapitalization.sentences, decoration: InputDecoration(hintText: 'Rooms, rules, what is nearby…'.tr)),
      const SizedBox(height: 18),
      ..._tagsEditor(),
    ];
  }

  void _addTag(String raw) {
    final tag = raw.replaceAll(RegExp(r'\s+'), ' ').trim();
    if (tag.length < 2 || _tags.length >= 10 || _tags.any((x) => x.toLowerCase() == tag.toLowerCase())) return;
    setState(() {
      _tags.add(tag.length > 30 ? tag.substring(0, 30) : tag);
      _tagInput.clear();
    });
  }

  Future<void> _loadTagIdeas() async {
    if (_tagIdeasCity == _city) return;
    _tagIdeasCity = _city;
    try {
      final r = await context.read<ApiClient>().get<Map<String, dynamic>>('/search/tags', query: {'city': _city});
      final ideas = {...(r['suggested'] as List).cast<String>(), ...(r['popular'] as List).cast<String>()}.toList();
      if (mounted) setState(() => _tagIdeas = ideas);
    } catch (_) {}
  }

  List<Widget> _tagsEditor() {
    _loadTagIdeas();
    final ideas = _tagIdeas.where((x) => !_tags.any((y) => y.toLowerCase() == x.toLowerCase())).take(12);
    return [
      const FieldLabel('Tags', optional: 'optional'),
      Text('Words buyers search for: nearby coaching, metro, separate entry… Up to 10.'.tr, style: AppText.body(12, color: AppColors.grey)),
      const SizedBox(height: 10),
      if (_tags.isNotEmpty) ...[
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final tag in _tags)
            InputChip(
              label: Text(tag.tr, style: AppText.body(13, weight: FontWeight.w600, color: Colors.white)),
              backgroundColor: AppColors.teal,
              deleteIconColor: Colors.white,
              side: BorderSide.none,
              shape: const StadiumBorder(),
              onDeleted: () => setState(() => _tags.remove(tag)),
            ),
        ]),
        const SizedBox(height: 10),
      ],
      Row(children: [
        Expanded(
          child: TextField(
            controller: _tagInput,
            enabled: _tags.length < 10,
            maxLength: 30,
            textInputAction: TextInputAction.done,
            onSubmitted: _addTag,
            decoration: InputDecoration(hintText: 'Type a tag and press Enter'.tr, counterText: ''),
          ),
        ),
        const SizedBox(width: 8),
        SecondaryButton('Add', icon: Icons.add_rounded, height: 52, onPressed: _tags.length >= 10 ? null : () => _addTag(_tagInput.text)),
      ]),
      const SizedBox(height: 10),
      Wrap(spacing: 6, runSpacing: 6, children: [
        for (final x in ideas)
          ActionChip(
            avatar: const Icon(Icons.add_rounded, size: 14, color: AppColors.label),
            label: Text(x.tr, style: AppText.body(12, weight: FontWeight.w600, color: AppColors.label)),
            onPressed: _tags.length >= 10 ? null : () => _addTag(x),
            backgroundColor: Colors.white,
            side: const BorderSide(color: AppColors.border),
            shape: const StadiumBorder(),
          ),
      ]),
    ];
  }

  List<Widget> _requirementsEditor() => [
        const SizedBox(height: 18),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: AppColors.line)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text("Owner's requirements".tr, style: AppText.body(15, weight: FontWeight.w600)),
            const SizedBox(height: 2),
            Text('Documents and rules a tenant must follow. Buyers see these before they call.'.tr, style: AppText.body(12, color: AppColors.grey)),
            for (final (g, title) in const [('docs', 'Documents'), ('rules', 'House rules')]) ...[
              const SizedBox(height: 14),
              SectionLabel(title),
              const SizedBox(height: 8),
              Wrap(spacing: 8, runSpacing: 8, children: [
                for (final r in requirementList.where((r) => r.$3 == g))
                  FilterChip(
                    label: Text(r.$2.tr),
                    selected: _requirements.contains(r.$1),
                    onSelected: (on) => setState(() => on ? _requirements.add(r.$1) : _requirements.remove(r.$1)),
                    selectedColor: AppColors.saffronTint,
                    checkmarkColor: AppColors.saffronText,
                    side: BorderSide(color: _requirements.contains(r.$1) ? AppColors.saffron : AppColors.border),
                    shape: const StadiumBorder(),
                    labelStyle: AppText.body(13, weight: FontWeight.w600, color: _requirements.contains(r.$1) ? AppColors.saffronText : AppColors.midnight),
                  ),
              ]),
            ],
            const SizedBox(height: 14),
            const FieldLabel('Anything else?', optional: 'optional'),
            TextField(controller: _reqNote, maxLines: 2, maxLength: 300, textCapitalization: TextCapitalization.sentences, decoration: InputDecoration(hintText: 'e.g. Local guardian must live in the city'.tr)),
          ]),
        ),
      ];

  List<Widget> _photos() {
    final total = _existingPhotos.length + _newPhotos.length;
    final tiles = <Widget>[
      for (final img in _existingPhotos) _PhotoTile(image: CachedNetworkImageProvider(img.thumbUrl), onRemove: () => _removeExisting(img)),
      for (final ph in _newPhotos) _PhotoTile(image: MemoryImage(ph.bytes), onRemove: () => setState(() => _newPhotos.remove(ph))),
    ];
    return [
      GridView.count(
        crossAxisCount: 3,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 8,
        crossAxisSpacing: 8,
        children: [
          for (var i = 0; i < tiles.length; i++)
            Stack(fit: StackFit.expand, children: [
              tiles[i],
              if (i == 0) const Positioned(left: 8, top: 8, child: Pill('Cover', bg: AppColors.midnight, fg: Colors.white, size: 11)),
            ]),
          if (total < 15)
            Material(
              color: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: const BorderSide(color: AppColors.greyLight, width: 1.5)),
              child: InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: _addPhotos,
                child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                  const Icon(Icons.add_a_photo_outlined, color: AppColors.teal),
                  const SizedBox(height: 6),
                  Text('Add photos'.tr, style: AppText.body(13, weight: FontWeight.w600)),
                ]),
              ),
            ),
        ],
      ),
      const SizedBox(height: 10),
      Text('{n} of {max} added · the first photo is the cover'.trf({'n': total, 'max': 15}), style: AppText.body(13, color: AppColors.grey)),
      const SizedBox(height: 18),
      Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: AppColors.ground, borderRadius: BorderRadius.circular(14)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Good photos to add'.tr, style: AppText.body(13, weight: FontWeight.w600)),
          const SizedBox(height: 8),
          for (final t in const ['Room with bed', 'Bathroom', 'Kitchen or mess', 'Building from outside'])
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(children: [
                const Icon(Icons.check_circle_outline_rounded, size: 18, color: AppColors.teal),
                const SizedBox(width: 10),
                Text(t.tr, style: AppText.body(14)),
              ]),
            ),
        ]),
      ),
    ];
  }

  List<Widget> _priceStep() {
    final unit = !_isRent ? 'Total price' : (_isPg ? 'Rent per bed, per month' : 'Rent per month');
    const amenities = ['wifi', 'ac', 'cooler', 'geyser', 'ro_water', 'study_table', 'laundry', 'cctv', 'warden', 'parking', 'power_backup', 'attached_bathroom', 'kitchen', 'lift'];
    return [
      Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(color: AppColors.ground, borderRadius: BorderRadius.circular(20)),
        child: Column(children: [
          Text(unit.tr, style: AppText.body(13, weight: FontWeight.w600, color: AppColors.grey)),
          const SizedBox(height: 6),
          Row(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.center, children: [
            Text('₹', style: AppText.display(28, color: AppColors.grey)),
            const SizedBox(width: 4),
            IntrinsicWidth(
              child: TextField(
                controller: _price,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(10)],
                style: AppText.display(40),
                decoration: const InputDecoration(filled: false, border: InputBorder.none, enabledBorder: InputBorder.none, focusedBorder: InputBorder.none, hintText: '0', contentPadding: EdgeInsets.zero),
                onChanged: (_) => setState(() {}),
              ),
            ),
          ]),
        ]),
      ),
      const SizedBox(height: 18),
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            FieldLabel(_isRent ? 'Deposit' : 'Booking amount'),
            TextField(controller: _deposit, keyboardType: TextInputType.number, inputFormatters: [FilteringTextInputFormatter.digitsOnly], decoration: const InputDecoration(prefixText: '₹ ', hintText: '0')),
          ]),
        ),
        const SizedBox(width: 10),
        if (_category != 'plot')
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              FieldLabel(_isPg ? 'Persons per room' : 'BHK'),
              _Stepper(
                value: _isPg ? _sharing : _bhk,
                onChanged: (v) => setState(() => _isPg ? _sharing = v : _bhk = v),
                min: 1,
                max: _isPg ? 6 : 6,
              ),
            ]),
          ),
      ]),
      if (_isBroker) ...[
        const SizedBox(height: 16),
        const FieldLabel('Brokerage', optional: '0 = none'),
        TextField(controller: _brokerage, keyboardType: TextInputType.number, inputFormatters: [FilteringTextInputFormatter.digitsOnly], decoration: const InputDecoration(prefixText: '₹ ', hintText: '0')),
      ],
      if (_isRent) ...[
        const SizedBox(height: 18),
        const FieldLabel('For'),
        SegmentedTabs<String>(options: const [('any', 'Anyone'), ('male', 'Boys'), ('female', 'Girls')], value: _gender, onChanged: (v) => setState(() => _gender = v)),
      ],
      const SizedBox(height: 18),
      const FieldLabel('Furnishing'),
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (final (id, label) in const [('fully', 'Furnished'), ('semi', 'Semi'), ('unfurnished', 'Unfurnished')])
          SelectChip(label, selected: _furnishing == id, onTap: () => setState(() => _furnishing = id)),
      ]),
      const SizedBox(height: 10),
      if (_isPg) SwitchRow(label: 'Food included'.tr, hint: 'Breakfast and dinner'.tr, value: _food, onChanged: (v) => setState(() => _food = v)),
      SwitchRow(label: 'Price negotiable'.tr, hint: 'Support can discuss the price'.tr, value: _negotiable, onChanged: (v) => setState(() => _negotiable = v)),
      const SizedBox(height: 18),
      const FieldLabel('What you offer'),
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (final a in amenities)
          FilterChip(
            label: Text(amenityLabel[a] ?? a),
            selected: _amenities.contains(a),
            onSelected: (on) => setState(() => on ? _amenities.add(a) : _amenities.remove(a)),
            selectedColor: AppColors.tealTint,
            checkmarkColor: AppColors.teal,
            side: BorderSide(color: _amenities.contains(a) ? AppColors.teal : AppColors.border),
            shape: const StadiumBorder(),
            labelStyle: AppText.body(13, weight: FontWeight.w600, color: _amenities.contains(a) ? AppColors.tealDark : AppColors.midnight),
          ),
      ]),
      ..._requirementsEditor(),
    ];
  }

  List<Widget> _review() {
    final cityLabel = context.read<AppData>().city(_city)?.name.tr ?? cityName(_city);
    final price = int.tryParse(_price.text) ?? 0;
    final photos = _existingPhotos.length + _newPhotos.length;
    final cover = _existingPhotos.isNotEmpty
        ? CachedNetworkImageProvider(_existingPhotos.first.thumbUrl) as ImageProvider
        : (_newPhotos.isNotEmpty ? MemoryImage(_newPhotos.first.bytes) : null);
    final rows = [
      ('Details', '${(_isRent ? '{type} for rent' : '{type} for sale').trf({'type': categoryLabel[_category]})} · ${_locality.text}, $cityLabel', 0),
      ('Photos', '{n} photos · cover set'.trf({'n': photos}), 1),
      ('Price', '${formatPrice(price)}${!_isRent ? '' : (_isPg ? '/bed' : '/month').tr}${(int.tryParse(_deposit.text) ?? 0) > 0 ? ' · ${'deposit {amount}'.trf({'amount': formatPrice(int.parse(_deposit.text))})}' : ''}', 2),
      ('Rules', [if (_isPg) '{n} per room'.trf({'n': _sharing}), if (_isRent && _gender != 'any') (_gender == 'male' ? 'boys' : 'girls').tr, if (_isPg && _food) 'food included'.tr, '{n} amenities'.trf({'n': _amenities.length})].join(' · '), 2),
      ('Tags', _tags.isEmpty ? 'None'.tr : _tags.map((x) => x.tr).join(' · '), 0),
      ("Owner's requirements", _requirements.isEmpty ? 'None'.tr : _requirements.map(requirementLabel).join(' · '), 2),
    ];
    return [
      Container(
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
        clipBehavior: Clip.antiAlias,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          SizedBox(height: 170, child: cover != null ? Image(image: cover, fit: BoxFit.cover) : const PhotoPlaceholder()),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(child: Text(_title.text, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(16, weight: FontWeight.w600))),
                Text(formatPrice(price), style: AppText.display(17)),
              ]),
              const SizedBox(height: 4),
              Text('${_locality.text}, $cityLabel', style: AppText.body(13, color: AppColors.grey)),
              const SizedBox(height: 10),
              Wrap(spacing: 6, runSpacing: 6, children: [
                if (!_isBroker || (int.tryParse(_brokerage.text) ?? 0) == 0) const Pill('No brokerage', size: 12),
                if (_isPg && _food) const Pill('Food included', size: 12),
                if (_furnishing == 'fully') const Pill('Furnished', size: 12),
              ]),
            ]),
          ),
        ]),
      ),
      const SizedBox(height: 14),
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
        child: Column(children: [
          for (final (i, (label, value, step)) in rows.indexed)
            Container(
              constraints: const BoxConstraints(minHeight: 56),
              decoration: BoxDecoration(border: i < rows.length - 1 ? const Border(bottom: BorderSide(color: AppColors.hairline)) : null),
              child: Row(children: [
                Container(width: 22, height: 22, decoration: const BoxDecoration(color: AppColors.teal, shape: BoxShape.circle), child: const Icon(Icons.check_rounded, size: 13, color: Colors.white)),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(label.tr, style: AppText.body(14, weight: FontWeight.w600)),
                    Text(value, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(12, color: AppColors.grey)),
                  ]),
                ),
                QuietButton('Edit', onPressed: () => setState(() => _step = step)),
              ]),
            ),
        ]),
      ),
    ];
  }
}

class _PhotoTile extends StatelessWidget {
  final ImageProvider image;
  final VoidCallback onRemove;
  const _PhotoTile({required this.image, required this.onRemove});

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: Stack(fit: StackFit.expand, children: [
          Image(image: image, fit: BoxFit.cover),
          Positioned(
            right: 4,
            top: 4,
            child: IconButton(
              tooltip: 'Remove photo'.tr,
              onPressed: onRemove,
              style: IconButton.styleFrom(backgroundColor: const Color(0x99111827), minimumSize: const Size(32, 32), padding: EdgeInsets.zero),
              icon: const Icon(Icons.close_rounded, size: 16, color: Colors.white),
            ),
          ),
        ]),
      );
}

class _Stepper extends StatelessWidget {
  final int value;
  final ValueChanged<int> onChanged;
  final int min;
  final int max;
  const _Stepper({required this.value, required this.onChanged, required this.min, required this.max});

  @override
  Widget build(BuildContext context) => Container(
        height: 54,
        padding: const EdgeInsets.symmetric(horizontal: 4),
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.border)),
        child: Row(children: [
          IconButton.filledTonal(
            tooltip: 'Fewer'.tr,
            onPressed: value > min ? () => onChanged(value - 1) : null,
            style: IconButton.styleFrom(backgroundColor: AppColors.fill, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10))),
            icon: const Icon(Icons.remove_rounded, color: AppColors.midnight),
          ),
          Expanded(child: Text('$value', textAlign: TextAlign.center, style: AppText.display(18))),
          IconButton.filledTonal(
            tooltip: 'More'.tr,
            onPressed: value < max ? () => onChanged(value + 1) : null,
            style: IconButton.styleFrom(backgroundColor: AppColors.fill, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10))),
            icon: const Icon(Icons.add_rounded, color: AppColors.midnight),
          ),
        ]),
      );
}
