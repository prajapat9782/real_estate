import 'dart:async';

import 'package:flutter_map/flutter_map.dart';
import 'package:go_router/go_router.dart';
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
import '../widgets/property_card.dart';
import '../widgets/ui.dart';
import '../i18n/i18n.dart';

/// Filters for the current city, mode and saved coaching (distance centre).
SearchFilters baseFilters(BuildContext context, {String mode = 'rent'}) {
  final prefs = context.read<PrefsState>();
  final f = SearchFilters().withMode(mode)..city = prefs.city;
  return f;
}

String shortPrice(int n) {
  if (n >= 10000000) return '₹${(n / 10000000).toStringAsFixed(1).replaceAll('.0', '')}Cr';
  if (n >= 100000) return '₹${(n / 100000).toStringAsFixed(1).replaceAll('.0', '')}L';
  if (n >= 1000) return '₹${(n / 1000).toStringAsFixed(1).replaceAll('.0', '')}k';
  return '₹$n';
}

// ================================================================ 1 · Home

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  String _mode = 'rent';
  List<Property>? _items;
  String? _error;
  String? _loadedFor;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final key = '${context.watch<PrefsState>().city}|$_mode';
    if (key != _loadedFor) {
      _loadedFor = key;
      _load();
    }
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final f = baseFilters(context, mode: _mode);
      final res = Paginated.fromJson(await context.read<ApiClient>().get<Map<String, dynamic>>('/properties', query: f.toQuery(1)..['limit'] = 5), Property.fromJson);
      if (mounted) setState(() => _items = res.items);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    }
  }

  void _openResults({bool near = false}) {
    final prefs = context.read<PrefsState>();
    final f = baseFilters(context, mode: _mode);
    if (near && prefs.coaching != null) {
      f
        ..lat = prefs.coaching!.lat
        ..lng = prefs.coaching!.lng
        ..nearLabel = prefs.coaching!.name
        ..sort = 'distance';
    }
    context.push('/results', extra: f);
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthState>().user;
    final prefs = context.watch<PrefsState>();
    final data = context.watch<AppData>();
    final city = data.city(prefs.city)?.name.tr ?? cityName(prefs.city);
    final firstName = (user?.name ?? '').split(' ').first;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          color: AppColors.teal,
          onRefresh: _load,
          child: ListView(padding: const EdgeInsets.fromLTRB(16, 12, 16, 24), children: [
            Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(firstName.isEmpty ? 'Welcome'.tr : 'Hi {name}'.trf({'name': firstName}), style: AppText.body(13, color: AppColors.grey)),
                  InkWell(
                    borderRadius: BorderRadius.circular(8),
                    onTap: () => showCitySheet(context),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(minHeight: 36),
                      child: Row(mainAxisSize: MainAxisSize.min, children: [
                        const Icon(Icons.place_outlined, color: AppColors.teal, size: 20),
                        const SizedBox(width: 4),
                        Text(city, style: AppText.display(20)),
                        const Icon(Icons.keyboard_arrow_down_rounded, size: 22),
                      ]),
                    ),
                  ),
                ]),
              ),
              Stack(children: [
                CircleIconButton(Icons.notifications_none_rounded, tooltip: 'Notifications'.tr, outlined: true, onPressed: () => context.push('/notifications')),
                if (data.unread > 0)
                  Positioned(
                    top: 10,
                    right: 11,
                    child: Container(width: 10, height: 10, decoration: BoxDecoration(color: AppColors.saffron, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2))),
                  ),
              ]),
            ]),
            const SizedBox(height: 20),
            Text('Find a place that\nfeels like home'.tr, style: AppText.display(28, height: 1.15)),
            const SizedBox(height: 20),
            Material(
              color: AppColors.fill,
              borderRadius: BorderRadius.circular(14),
              child: InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: () => _openResults(),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 6, 6, 6),
                  child: Row(children: [
                    const Icon(Icons.search_rounded, color: AppColors.grey, size: 21),
                    const SizedBox(width: 10),
                    Expanded(child: Text('Locality, landmark or coaching'.tr, style: AppText.body(15, color: AppColors.grey))),
                    Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(color: AppColors.midnight, borderRadius: BorderRadius.circular(10)),
                      child: const Icon(Icons.tune_rounded, color: Colors.white, size: 18),
                    ),
                  ]),
                ),
              ),
            ),
            const SizedBox(height: 16),
            SegmentedTabs<String>(
              options: const [('rent', 'Rent'), ('pg', 'PG / Hostel'), ('buy', 'Buy')],
              value: _mode,
              onChanged: (m) {
                setState(() => _mode = m);
                _loadedFor = null;
                didChangeDependencies();
              },
            ),
            const SizedBox(height: 16),
            _NearCard(
              place: prefs.coaching,
              onTap: () => prefs.coaching == null ? context.push('/coaching') : _openResults(near: true),
              onEdit: () => context.push('/coaching'),
            ),
            const SizedBox(height: 22),
            Row(crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
              Expanded(child: Text('New in {city}'.trf({'city': city}), style: AppText.display(18))),
              QuietButton('See all', onPressed: () => _openResults()),
            ]),
            const SizedBox(height: 8),
            if (_error != null)
              StateView(message: _error!, icon: Icons.wifi_off_rounded, onRetry: _load)
            else if (_items == null)
              const Padding(padding: EdgeInsets.all(40), child: Center(child: CircularProgressIndicator(color: AppColors.teal)))
            else if (_items!.isEmpty)
              StateView(message: 'No places in $city yet for this search. Try another city or mode.', icon: Icons.search_off_rounded)
            else
              for (final p in _items!) Padding(padding: const EdgeInsets.only(bottom: 14), child: PropertyCard(p: p)),
          ]),
        ),
      ),
    );
  }
}

class _NearCard extends StatelessWidget {
  final SavedPlace? place;
  final VoidCallback onTap;
  final VoidCallback onEdit;
  const _NearCard({required this.place, required this.onTap, required this.onEdit});

  @override
  Widget build(BuildContext context) => Material(
        color: AppColors.tealTint,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(color: AppColors.teal, borderRadius: BorderRadius.circular(12)),
                child: const Icon(Icons.school_outlined, color: Colors.white, size: 22),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(place == null ? 'Near your coaching'.tr : 'Near {place}'.trf({'place': place!.name}), maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(15, weight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text(
                    (place == null ? 'Add your coaching or college to see distances' : 'Rooms sorted by distance from here').tr,
                    style: AppText.body(13, color: AppColors.tealDark),
                  ),
                ]),
              ),
              if (place != null)
                IconButton(tooltip: 'Change place'.tr, onPressed: onEdit, icon: const Icon(Icons.edit_outlined, color: AppColors.tealDark, size: 20))
              else
                const Icon(Icons.chevron_right_rounded, color: AppColors.tealDark),
            ]),
          ),
        ),
      );
}

// ================================================================ 2 · Results

class ResultsScreen extends StatefulWidget {
  final SearchFilters? initial;
  const ResultsScreen({super.key, this.initial});
  @override
  State<ResultsScreen> createState() => _ResultsScreenState();
}

class _ResultsScreenState extends State<ResultsScreen> {
  late SearchFilters _f = widget.initial ?? baseFilters(context);
  late final _q = TextEditingController(text: _f.q ?? '');
  final _scroll = ScrollController();
  final List<Property> _items = [];
  int _page = 1;
  int _total = 0;
  Map<String, dynamic>? _understood;
  String? _relaxed;
  bool _loading = false;
  bool _hasMore = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _reload();
    _scroll.addListener(() {
      if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 500) _more();
    });
  }

  @override
  void dispose() {
    _q.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _reload() async {
    _items.clear();
    _page = 1;
    _hasMore = true;
    await _more();
  }

  Future<void> _more() async {
    if (_loading || !_hasMore) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final json = await context.read<ApiClient>().get<Map<String, dynamic>>('/properties', query: _f.toQuery(_page));
      final res = Paginated.fromJson(json, Property.fromJson);
      setState(() {
        if (_page == 1) {
          _understood = json['understood'] as Map<String, dynamic>?;
          _relaxed = json['relaxed'] as String?;
        }
        _items.addAll(res.items);
        _total = res.total;
        _hasMore = res.page < res.totalPages;
        _page++;
      });
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _alertLabel() {
    final q = _f.q?.trim() ?? '';
    if (q.isNotEmpty) return q;
    return [if (_f.city != null) cityName(_f.city!), ...understoodChips(_understood), ..._activeChips().map((c) => c.$1)].join(' · ');
  }

  void _apply(SearchFilters f) {
    setState(() => _f = f);
    _reload();
  }

  Future<void> _openFilters() async {
    final res = await showFiltersSheet(context, _f);
    if (res != null) _apply(res);
  }

  Future<void> _pickSort() async {
    final options = [('newest', 'Newest first'), ('price_asc', 'Price: low to high'), ('price_desc', 'Price: high to low'), if (_f.lat != null) ('distance', 'Nearest first')];
    final picked = await showAppSheet<String>(
      context,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text('Sort by'.tr, style: AppText.display(22)),
          const SizedBox(height: 14),
          for (final (v, l) in options) ...[
            OptionTile(title: l, selected: _f.sort == v, minHeight: 54, onTap: () => Navigator.of(ctx).pop(v)),
            const SizedBox(height: 8),
          ],
        ]),
      ),
    );
    if (picked != null) _apply(_f.copy()..sort = picked);
  }

  List<(String, VoidCallback)> _activeChips() {
    final f = _f;
    String? budget;
    if (f.maxPrice != null) budget = 'Under {price}'.trf({'price': shortPrice(f.maxPrice!)});
    return [
      if (f.categories.isNotEmpty) (f.categories.map((c) => categoryLabel[c] ?? c).join(', '), () => _apply(f.copy()..categories = {})),
      if (budget != null) (budget, () => _apply(f.copy()..maxPrice = null)),
      if (f.gender != null) (f.gender == 'male' ? 'Boys' : 'Girls', () => _apply(f.copy()..gender = null)),
      if (f.lat != null) ('Near {place}'.trf({'place': f.nearLabel ?? 'you'.tr}), () => _apply(f.copy()..lat = null..lng = null..nearLabel = null..sort = 'newest')),
      if (f.foodIncluded) ('Food', () => _apply(f.copy()..foodIncluded = false)),
      if (f.noBrokerage) ('No brokerage', () => _apply(f.copy()..noBrokerage = false)),
      if (f.verifiedOnly) ('Verified', () => _apply(f.copy()..verifiedOnly = false)),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final chips = _activeChips();
    final sortLabel = switch (_f.sort) { 'price_asc' => 'Price ↑', 'price_desc' => 'Price ↓', 'distance' => 'Nearest first', _ => 'Newest first' };
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Stack(children: [
          Column(children: [
            Container(
              padding: const EdgeInsets.fromLTRB(8, 8, 16, 12),
              decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: AppColors.hairline))),
              child: Column(children: [
                Row(children: [
                  const BackArrow(),
                  const SizedBox(width: 4),
                  Expanded(
                    child: SuggestField(
                      controller: _q,
                      city: _f.city,
                      onSearch: (v) => _apply(_f.copy()..q = v.trim()),
                      builder: (ctx, controller, focus, submit) => TextField(
                      controller: controller,
                      focusNode: focus,
                      textInputAction: TextInputAction.search,
                      onSubmitted: (_) => submit(),
                      style: AppText.body(15, weight: FontWeight.w500),
                      decoration: InputDecoration(
                        hintText: '${cityName(_f.city ?? '')} · ${'locality or landmark'.tr}'.replaceFirst(RegExp(r'^ · '), ''),
                        filled: true,
                        fillColor: AppColors.fill,
                        prefixIcon: const Icon(Icons.search_rounded, color: AppColors.grey, size: 20),
                        contentPadding: const EdgeInsets.symmetric(vertical: 12),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                      ),
                    ),
                    ),
                  ),
                ]),
                const SizedBox(height: 10),
                SizedBox(
                  height: 36,
                  child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.only(left: 8), children: [
                    ActionChip(
                      onPressed: _openFilters,
                      avatar: const Icon(Icons.tune_rounded, size: 16, color: Colors.white),
                      label: Text(_f.activeCount > 0 ? '${'Filters'.tr} · ${_f.activeCount}' : 'Filters'.tr, style: AppText.body(13, weight: FontWeight.w600, color: Colors.white)),
                      backgroundColor: AppColors.midnight,
                      side: BorderSide.none,
                      shape: const StadiumBorder(),
                    ),
                    for (final (label, remove) in chips) ...[
                      const SizedBox(width: 8),
                      InputChip(
                        label: Text(label.tr, style: AppText.body(13, weight: FontWeight.w600, color: AppColors.tealDark)),
                        onDeleted: remove,
                        deleteIcon: const Icon(Icons.close_rounded, size: 16),
                        deleteIconColor: AppColors.tealDark,
                        backgroundColor: AppColors.tealTint,
                        side: BorderSide.none,
                        shape: const StadiumBorder(),
                      ),
                    ],
                  ]),
                ),
              ]),
            ),
            Expanded(
              child: RefreshIndicator(
                color: AppColors.teal,
                onRefresh: _reload,
                child: CustomScrollView(controller: _scroll, slivers: [
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(16, 10, 8, 4),
                    sliver: SliverToBoxAdapter(
                      child: Row(children: [
                        Text.rich(TextSpan(children: [
                          TextSpan(text: '$_total', style: AppText.body(14, weight: FontWeight.w700)),
                          TextSpan(text: ' places'.tr, style: AppText.body(14, color: AppColors.grey)),
                        ])),
                        const Spacer(),
                        TextButton.icon(
                          onPressed: _pickSort,
                          iconAlignment: IconAlignment.end,
                          icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 18),
                          label: Text(sortLabel.tr, style: AppText.body(14, weight: FontWeight.w600)),
                          style: TextButton.styleFrom(foregroundColor: AppColors.midnight),
                        ),
                      ]),
                    ),
                  ),
                  if (understoodChips(_understood).isNotEmpty)
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                      sliver: SliverToBoxAdapter(
                        child: Wrap(spacing: 6, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
                          const Icon(Icons.auto_awesome_rounded, size: 15, color: AppColors.teal),
                          Text('Searching for'.tr, style: AppText.body(12, color: AppColors.grey)),
                          for (final c in understoodChips(_understood)) Pill(c, size: 12),
                        ]),
                      ),
                    ),
                  if (_relaxed != null && _items.isNotEmpty)
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
                      sliver: SliverToBoxAdapter(
                        child: Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(color: AppColors.saffronSoft, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.saffronLine)),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              const Icon(Icons.info_outline_rounded, size: 19, color: AppColors.saffronText),
                              const SizedBox(width: 10),
                              Expanded(child: Text(relaxedNote(_relaxed!), style: AppText.body(13, color: AppColors.saffronDeep, height: 1.4))),
                            ]),
                            const SizedBox(height: 10),
                            AlertButton(filters: _f, label: _alertLabel()),
                          ]),
                        ),
                      ),
                    ),
                  if (_items.isEmpty && !_loading)
                    SliverFillRemaining(
                      hasScrollBody: false,
                      child: _error != null
                          ? StateView(message: _error!, icon: Icons.wifi_off_rounded, onRetry: _reload)
                          : Padding(
                              padding: const EdgeInsets.all(28),
                              child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                                const Center(child: IconBadge(Icons.search_off_rounded, solid: AppColors.fill, tint: AppColors.ground, ring: Colors.white, iconColor: AppColors.grey, size: 76)),
                                const SizedBox(height: 18),
                                Text('Nothing listed here yet. Turn on an alert and we will tell you as soon as a matching place is added.'.tr,
                                    textAlign: TextAlign.center, style: AppText.body(15, color: AppColors.grey, height: 1.5)),
                                const SizedBox(height: 18),
                                AlertButton(filters: _f, label: _alertLabel(), strong: true),
                                const SizedBox(height: 8),
                                QuietButton('Clear filters', onPressed: () => _apply(baseFilters(context))),
                              ]),
                            ),
                    ),
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 100),
                    sliver: SliverList.separated(
                      itemCount: _items.length + (_loading ? 1 : 0),
                      separatorBuilder: (_, _) => const SizedBox(height: 14),
                      itemBuilder: (_, i) => i >= _items.length
                          ? const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator(color: AppColors.teal)))
                          : PropertyCard(p: _items[i]),
                    ),
                  ),
                ]),
              ),
            ),
          ]),
          Positioned(
            bottom: 24,
            left: 0,
            right: 0,
            child: Center(
              child: FilledButton.icon(
                onPressed: () => context.push('/map', extra: _f),
                icon: const Icon(Icons.map_outlined, size: 18),
                label: Text('Map'.tr, style: AppText.body(14, weight: FontWeight.w600, color: Colors.white)),
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.midnight,
                  minimumSize: const Size(0, 48),
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  shape: const StadiumBorder(),
                  elevation: 6,
                  shadowColor: const Color(0x40111827),
                ),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}

// ================================================================ 3 · Filters

Future<SearchFilters?> showFiltersSheet(BuildContext context, SearchFilters current) =>
    showAppSheet<SearchFilters>(context, builder: (_) => _FiltersSheet(initial: current.copy()));

class _FiltersSheet extends StatefulWidget {
  final SearchFilters initial;
  const _FiltersSheet({required this.initial});
  @override
  State<_FiltersSheet> createState() => _FiltersSheetState();
}

class _FiltersSheetState extends State<_FiltersSheet> {
  late final SearchFilters f = widget.initial;
  int? _count;
  Timer? _debounce;

  static const _budgets = [(5000, '₹5k'), (10000, '₹10k'), (15000, '₹15k'), (null, 'Any')];

  @override
  void initState() {
    super.initState();
    _countNow();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  void _changed(VoidCallback fn) {
    setState(fn);
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), _countNow);
  }

  Future<void> _countNow() async {
    try {
      final res = await context.read<ApiClient>().get<Map<String, dynamic>>('/properties', query: f.toQuery(1)..['limit'] = 1..['exact'] = true);
      if (mounted) setState(() => _count = (res['total'] as num).toInt());
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final budgetIndex = _budgets.indexWhere((b) => b.$1 == f.maxPrice).clamp(0, 3);
    final budgetText = f.maxPrice == null ? 'Any budget'.tr : 'Up to {price}'.trf({'price': formatPrice(f.maxPrice!)});
    return ConstrainedBox(
      constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.86),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 14, 8),
          child: Row(children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Filters'.tr, style: AppText.display(24)),
                Text(_count == null ? 'Counting…'.tr : '{n} places match'.trf({'n': _count}), style: AppText.body(13, weight: FontWeight.w600, color: AppColors.tealDark)),
              ]),
            ),
            CircleIconButton(Icons.close_rounded, tooltip: 'Close'.tr, background: AppColors.fill, onPressed: () => Navigator.of(context).pop()),
          ]),
        ),
        Flexible(
          child: ListView(shrinkWrap: true, padding: const EdgeInsets.fromLTRB(20, 4, 20, 8), children: [
            if (f.listingType == 'rent' || f.listingType == 'sale') ...[
              Text('Property type'.tr, style: AppText.body(14, weight: FontWeight.w700)),
              const SizedBox(height: 10),
              GridView.count(
                crossAxisCount: 3,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
                childAspectRatio: 2.3,
                children: [
                  for (final e in categoryLabel.entries.where((e) => e.key != 'commercial'))
                    _CheckTile(
                      label: e.value,
                      selected: f.categories.contains(e.key),
                      onTap: () => _changed(() => f.categories.contains(e.key) ? f.categories.remove(e.key) : f.categories.add(e.key)),
                    ),
                ],
              ),
              const SizedBox(height: 22),
            ],
            if (f.listingType == 'rent') ...[
              Text('Monthly budget'.tr, style: AppText.body(14, weight: FontWeight.w700)),
              const SizedBox(height: 2),
              Text(budgetText, style: AppText.display(20)),
              SliderTheme(
                data: SliderTheme.of(context).copyWith(
                  activeTrackColor: AppColors.teal,
                  inactiveTrackColor: AppColors.line,
                  thumbColor: AppColors.teal,
                  overlayColor: AppColors.teal.withValues(alpha: 0.12),
                  trackHeight: 4,
                ),
                child: Slider(
                  value: budgetIndex.toDouble(),
                  min: 0,
                  max: 3,
                  divisions: 3,
                  label: _budgets[budgetIndex].$2.tr,
                  onChanged: (v) => _changed(() => f.maxPrice = _budgets[v.round()].$1),
                ),
              ),
              Row(children: [
                for (var i = 0; i < _budgets.length; i++) ...[
                  if (i > 0) const SizedBox(width: 6),
                  Expanded(child: SelectChip(_budgets[i].$2, dark: true, selected: budgetIndex == i, onTap: () => _changed(() => f.maxPrice = _budgets[i].$1))),
                ],
              ]),
              const SizedBox(height: 22),
              Text('For'.tr, style: AppText.body(14, weight: FontWeight.w700)),
              const SizedBox(height: 10),
              SegmentedTabs<String?>(
                options: const [(null, 'Anyone'), ('male', 'Boys'), ('female', 'Girls')],
                value: f.gender,
                onChanged: (v) => _changed(() => f.gender = v),
              ),
              const SizedBox(height: 22),
            ],
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14),
              decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
              child: Column(children: [
                if (f.listingType == 'rent') SwitchRow(label: 'Food included'.tr, hint: 'Breakfast and dinner'.tr, value: f.foodIncluded, onChanged: (v) => _changed(() => f.foodIncluded = v)),
                SwitchRow(label: 'No brokerage'.tr, hint: 'Direct and PG owner listings only'.tr, value: f.noBrokerage, onChanged: (v) => _changed(() => f.noBrokerage = v)),
                SwitchRow(label: 'Verified only'.tr, hint: 'Sellers checked by our team'.tr, value: f.verifiedOnly, divider: false, onChanged: (v) => _changed(() => f.verifiedOnly = v)),
              ]),
            ),
          ]),
        ),
        Container(
          padding: const EdgeInsets.fromLTRB(12, 12, 20, 12),
          decoration: const BoxDecoration(border: Border(top: BorderSide(color: AppColors.hairline))),
          child: Row(children: [
            QuietButton('Clear all', color: AppColors.midnight, underline: true, onPressed: () {
              _changed(() {
                f
                  ..categories = {}
                  ..maxPrice = null
                  ..minPrice = null
                  ..gender = null
                  ..foodIncluded = false
                  ..noBrokerage = false
                  ..verifiedOnly = false;
              });
            }),
            const SizedBox(width: 8),
            Expanded(
              child: PrimaryButton(_count == null ? 'Show places' : 'Show $_count places', trailingIcon: Icons.arrow_forward_rounded, onPressed: () => Navigator.of(context).pop(f)),
            ),
          ]),
        ),
      ]),
    );
  }
}

class _CheckTile extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _CheckTile({required this.label, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) => Semantics(
        checked: selected,
        child: Material(
          color: selected ? AppColors.tealTint : Colors.white,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: BorderSide(color: selected ? AppColors.teal : AppColors.border, width: selected ? 2 : 1)),
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              child: Row(children: [
                AnimatedContainer(
                  duration: const Duration(milliseconds: 120),
                  width: 18,
                  height: 18,
                  decoration: BoxDecoration(
                    color: selected ? AppColors.teal : Colors.white,
                    borderRadius: BorderRadius.circular(6),
                    border: selected ? null : Border.all(color: AppColors.greyLight, width: 1.5),
                  ),
                  child: selected ? const Icon(Icons.check_rounded, size: 13, color: Colors.white) : null,
                ),
                const SizedBox(width: 8),
                Flexible(child: Text(label.tr, style: AppText.body(14, weight: FontWeight.w600))),
              ]),
            ),
          ),
        ),
      );
}

// ================================================================ 9 · Map

class MapScreen extends StatefulWidget {
  final SearchFilters? filters;
  const MapScreen({super.key, this.filters});
  @override
  State<MapScreen> createState() => _MapScreenState();
}

class _MapScreenState extends State<MapScreen> {
  late SearchFilters _f = widget.filters ?? baseFilters(context);
  List<Property> _items = [];
  Property? _sel;
  final _map = MapController();
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = Paginated.fromJson(
        await context.read<ApiClient>().get<Map<String, dynamic>>('/properties', query: _f.toQuery(1)..['limit'] = 50),
        Property.fromJson,
      );
      if (!mounted) return;
      setState(() {
        _items = res.items;
        _sel = res.items.isNotEmpty ? res.items.first : null;
      });
      if (res.items.isNotEmpty && _f.lat == null) {
        _map.fitCamera(CameraFit.coordinates(coordinates: [for (final p in res.items) LatLng(p.lat, p.lng)], padding: const EdgeInsets.fromLTRB(60, 160, 60, 220), maxZoom: 15));
      }
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final city = context.read<AppData>().city(_f.city ?? '');
    final center = _f.lat != null ? LatLng(_f.lat!, _f.lng!) : (city != null ? LatLng(city.lat, city.lng) : const LatLng(25.2138, 75.8648));
    final summary = [
      if (_f.categories.isNotEmpty) _f.categories.map((c) => categoryLabel[c]).join(', '),
      if (_f.maxPrice != null) 'under {price}'.trf({'price': shortPrice(_f.maxPrice!)}),
    ].join(' · ');

    return Scaffold(
      body: Stack(children: [
        FlutterMap(
          mapController: _map,
          options: MapOptions(initialCenter: center, initialZoom: 14, onTap: (_, _) => setState(() => _sel = null)),
          children: [
            TileLayer(urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', userAgentPackageName: 'in.roomsetu.property_app'),
            if (_f.lat != null)
              CircleLayer(circles: [
                CircleMarker(
                  point: center,
                  radius: _f.radiusKm * 1000,
                  useRadiusInMeter: true,
                  color: AppColors.saffron.withValues(alpha: 0.08),
                  borderColor: AppColors.saffron,
                  borderStrokeWidth: 2,
                ),
              ]),
            MarkerLayer(markers: [
              if (_f.lat != null)
                Marker(point: center, width: 150, height: 34, child: Center(child: Pill.saffron(_f.nearLabel ?? 'You', icon: Icons.school_outlined))),
              for (final p in _items)
                Marker(
                  point: LatLng(p.lat, p.lng),
                  width: 84,
                  height: 40,
                  child: Center(
                    child: GestureDetector(
                      onTap: () => setState(() => _sel = p),
                      child: AnimatedScale(
                        scale: _sel?.id == p.id ? 1.1 : 1,
                        duration: const Duration(milliseconds: 150),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                          decoration: BoxDecoration(
                            color: _sel?.id == p.id ? AppColors.midnight : Colors.white,
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(color: _sel?.id == p.id ? Colors.white : AppColors.line, width: _sel?.id == p.id ? 2 : 1),
                            boxShadow: const [BoxShadow(color: Color(0x2E111827), blurRadius: 12, offset: Offset(0, 4))],
                          ),
                          child: Text(shortPrice(p.price), style: AppText.body(13, weight: FontWeight.w700, color: _sel?.id == p.id ? Colors.white : AppColors.midnight)),
                        ),
                      ),
                    ),
                  ),
                ),
            ]),
            SimpleAttributionWidget(source: Text('OpenStreetMap contributors'.tr)),
          ],
        ),
        SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: Row(children: [
              CircleIconButton(Icons.arrow_back_ios_new_rounded, tooltip: 'Back to list'.tr, shadow: true, onPressed: () => context.pop()),
              const SizedBox(width: 8),
              Expanded(
                child: Material(
                  color: Colors.white,
                  elevation: 3,
                  shadowColor: const Color(0x33111827),
                  borderRadius: BorderRadius.circular(14),
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(14, 6, 6, 6),
                    child: Row(children: [
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                          Text(_f.nearLabel != null ? 'Near {place}'.trf({'place': _f.nearLabel}) : (city?.name.tr ?? cityName(_f.city ?? '')), maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(14, weight: FontWeight.w600)),
                          Text(_loading ? 'Loading…'.tr : '${'{n} on map'.trf({'n': _items.length})}${summary.isEmpty ? '' : ' · $summary'}', maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(12, color: AppColors.grey)),
                        ]),
                      ),
                      IconButton.filled(
                        tooltip: 'Filters'.tr,
                        onPressed: () async {
                          final res = await showFiltersSheet(context, _f);
                          if (res != null) {
                            setState(() => _f = res);
                            _load();
                          }
                        },
                        style: IconButton.styleFrom(backgroundColor: AppColors.midnight, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10))),
                        icon: const Icon(Icons.tune_rounded, size: 18, color: Colors.white),
                      ),
                    ]),
                  ),
                ),
              ),
            ]),
          ),
        ),
        Positioned(
          left: 16,
          right: 16,
          bottom: 24,
          child: SafeArea(
            top: false,
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              FilledButton.icon(
                onPressed: () => context.pop(),
                icon: const Icon(Icons.format_list_bulleted_rounded, size: 18),
                label: Text('List'.tr, style: AppText.body(13, weight: FontWeight.w600, color: Colors.white)),
                style: FilledButton.styleFrom(backgroundColor: AppColors.midnight, minimumSize: const Size(0, 40), shape: const StadiumBorder()),
              ),
              if (_sel != null) ...[
                const SizedBox(height: 12),
                Material(
                  color: Colors.white,
                  elevation: 8,
                  shadowColor: const Color(0x2E111827),
                  borderRadius: BorderRadius.circular(20),
                  child: PropertyRow(p: _sel!),
                ),
              ],
            ]),
          ),
        ),
      ]),
    );
  }
}


// ================================================================ search helpers

/// Text field with suggestions as you type: areas, coaching / colleges, tags and searches that worked for others.
class SuggestField extends StatefulWidget {
  final TextEditingController controller;
  final String? city;
  final void Function(String) onSearch;
  final Widget Function(BuildContext, TextEditingController, FocusNode, VoidCallback submit) builder;
  const SuggestField({super.key, required this.controller, required this.city, required this.onSearch, required this.builder});

  @override
  State<SuggestField> createState() => _SuggestFieldState();
}

class _SuggestFieldState extends State<SuggestField> {
  final _focus = FocusNode();
  Timer? _debounce;

  @override
  void dispose() {
    _focus.dispose();
    _debounce?.cancel();
    super.dispose();
  }

  Future<List<Suggestion>> _fetch(String text) {
    final done = Completer<List<Suggestion>>();
    _debounce?.cancel();
    if (text.trim().length < 2) return Future.value(const []);
    _debounce = Timer(const Duration(milliseconds: 200), () async {
      try {
        final list = await context.read<ApiClient>().get<List<dynamic>>('/search/suggest', query: {'q': text.trim(), if (widget.city != null) 'city': widget.city});
        done.complete(list.map((e) => Suggestion.fromJson(e as Map<String, dynamic>)).toList());
      } catch (_) {
        done.complete(const []);
      }
    });
    return done.future;
  }

  @override
  Widget build(BuildContext context) => RawAutocomplete<Suggestion>(
        textEditingController: widget.controller,
        focusNode: _focus,
        displayStringForOption: (s) => s.text,
        optionsBuilder: (v) => _fetch(v.text),
        onSelected: (s) => widget.onSearch(s.text),
        fieldViewBuilder: (ctx, controller, focus, _) => widget.builder(ctx, controller, focus, () => widget.onSearch(controller.text)),
        optionsViewBuilder: (ctx, onSelected, options) => Align(
          alignment: Alignment.topLeft,
          child: Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Material(
              color: Colors.white,
              elevation: 8,
              shadowColor: const Color(0x22111827),
              borderRadius: BorderRadius.circular(16),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 320, maxWidth: 520),
                child: ListView(padding: const EdgeInsets.symmetric(vertical: 6), shrinkWrap: true, children: [
                  for (final s in options)
                    InkWell(
                      onTap: () => onSelected(s),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                        child: Row(children: [
                          Icon(switch (s.kind) { 'locality' => Icons.place_outlined, 'landmark' => Icons.school_outlined, 'tag' => Icons.sell_outlined, _ => Icons.trending_up_rounded }, size: 18, color: AppColors.teal),
                          const SizedBox(width: 12),
                          Expanded(child: Text(s.text, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(14, weight: FontWeight.w500))),
                          Text(switch (s.kind) { 'locality' => 'Area', 'landmark' => 'Landmark', 'tag' => 'Tag', _ => 'Popular' }.tr, style: AppText.body(12, color: AppColors.grey)),
                        ]),
                      ),
                    ),
                ]),
              ),
            ),
          ),
        ),
      );
}

/// "Tell me when available": saves the search as an alert (asks to log in first).
class AlertButton extends StatefulWidget {
  final SearchFilters filters;
  final String label;
  final bool strong;
  const AlertButton({super.key, required this.filters, required this.label, this.strong = false});

  @override
  State<AlertButton> createState() => _AlertButtonState();
}

class _AlertButtonState extends State<AlertButton> {
  bool _busy = false;
  bool _done = false;

  Future<void> _save() async {
    if (!context.read<AuthState>().loggedIn) {
      context.push('/login?next=/results');
      return;
    }
    setState(() => _busy = true);
    try {
      await context.read<ApiClient>().post('/search/alerts', {
        'label': widget.label.isEmpty ? 'My search'.tr : (widget.label.length > 120 ? widget.label.substring(0, 120) : widget.label),
        'params': widget.filters.toAlertParams(),
      });
      if (mounted) setState(() => _done = true);
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_done) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(color: AppColors.tealTint, borderRadius: BorderRadius.circular(12)),
        child: Row(children: [
          const Icon(Icons.notifications_active_rounded, size: 18, color: AppColors.tealDark),
          const SizedBox(width: 10),
          Expanded(child: Text("Alert on. We'll notify you when a matching place is listed.".tr, style: AppText.body(13, weight: FontWeight.w600, color: AppColors.tealDark))),
        ]),
      );
    }
    return widget.strong
        ? PrimaryButton('Tell me when available', icon: Icons.notifications_none_rounded, busy: _busy, onPressed: _save)
        : SecondaryButton('Tell me when available', icon: Icons.notifications_none_rounded, onPressed: _busy ? null : _save, height: 44);
  }
}
