import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../i18n/i18n.dart';
import '../state/data.dart';
import '../theme.dart';
import '../utils/format.dart';
import 'ui.dart';

/// "N people are looking for X here" for one area.
class DemandItem {
  final String key, city, locality, listingType, category, gender, lastAt;
  final int people;
  final int? budget;
  final bool food;
  DemandItem.fromJson(Map<String, dynamic> j)
      : key = j['key'] as String,
        city = j['city'] as String,
        locality = j['locality'] as String? ?? '',
        listingType = j['listingType'] as String? ?? 'rent',
        category = j['category'] as String? ?? '',
        gender = j['gender'] as String? ?? '',
        lastAt = j['lastAt'] as String,
        people = (j['people'] as num).toInt(),
        budget = (j['budget'] as num?)?.toInt(),
        food = j['food'] as bool? ?? false;

  /// "Girls PG · Food included · Up to ₹7,000" in the chosen language.
  String get text => [
        [if (gender.isNotEmpty) (gender == 'male' ? 'Boys' : 'Girls').tr, category.isNotEmpty ? (categoryLabel[category] ?? category) : (listingType == 'sale' ? 'Property to buy' : 'Place on rent').tr].join(' '),
        if (food) 'Food included'.tr,
        if (budget != null) 'Up to {price}'.trf({'price': formatPrice(budget!)}),
      ].join(' · ');

  /// Add property, already filled in.
  String get prefillRoute => Uri(path: '/seller/new', queryParameters: {
        'city': city,
        'listingType': listingType,
        if (locality.isNotEmpty) 'locality': locality,
        if (category.isNotEmpty) 'category': category,
        if (gender.isNotEmpty) 'gender': gender,
        if (food) 'food': 'true',
      }).toString();
}

typedef Area = ({String city, String locality});

/// Seller dashboard card: my areas + unmet demand there.
class AreaDemandCard extends StatefulWidget {
  const AreaDemandCard({super.key});
  @override
  State<AreaDemandCard> createState() => _AreaDemandCardState();
}

class _AreaDemandCardState extends State<AreaDemandCard> {
  List<Area>? _areas;
  List<DemandItem> _items = [];
  bool _all = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<ApiClient>().get<Map<String, dynamic>>('/seller/demand');
      if (!mounted) return;
      setState(() {
        _areas = (r['areas'] as List).map((a) => (city: a['city'] as String, locality: a['locality'] as String? ?? '')).toList();
        _items = (r['items'] as List).map((e) => DemandItem.fromJson(e as Map<String, dynamic>)).toList();
      });
    } catch (_) {
      if (mounted) setState(() => _areas = []);
    }
  }

  String _areaLabel(Area a) => a.locality.isNotEmpty ? '${a.locality}, ${cityName(a.city)}' : 'All of {city}'.trf({'city': cityName(a.city)});

  Future<void> _edit() async {
    final saved = await showAppSheet<bool>(context, builder: (_) => _AreasSheet(initial: _areas ?? const []));
    if (saved == true) _load();
  }

  @override
  Widget build(BuildContext context) {
    final areas = _areas;
    if (areas == null) return const SizedBox.shrink();
    final shown = _all ? _items : _items.take(3).toList();
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(20), border: Border.all(color: AppColors.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(color: AppColors.saffron, borderRadius: BorderRadius.circular(12)),
            child: const Icon(Icons.groups_rounded, size: 21, color: AppColors.midnight),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Demand in your area'.tr, style: AppText.body(15, weight: FontWeight.w600)),
              const SizedBox(height: 2),
              Text(areas.isEmpty ? 'Choose your areas to hear when people are looking there.'.tr : areas.map(_areaLabel).join(' · '),
                  style: AppText.body(12, color: AppColors.grey, height: 1.4)),
            ]),
          ),
          QuietButton(areas.isEmpty ? 'Choose areas' : 'Edit', onPressed: _edit),
        ]),
        if (areas.isNotEmpty && _items.isEmpty) ...[
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: AppColors.ground, borderRadius: BorderRadius.circular(12)),
            child: Text('No unmet demand right now. We will tell you as soon as people search here and find nothing.'.tr, style: AppText.body(12, color: AppColors.grey, height: 1.4)),
          ),
        ],
        for (final d in shown) ...[
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: AppColors.saffronSoft, borderRadius: BorderRadius.circular(14)),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text.rich(TextSpan(children: [
                    TextSpan(text: (d.people == 1 ? '{n} person looking' : '{n} people looking').trf({'n': d.people}), style: AppText.body(14, weight: FontWeight.w600)),
                    TextSpan(text: ' · ${d.locality.isNotEmpty ? d.locality : cityName(d.city)}', style: AppText.body(14, weight: FontWeight.w600, color: AppColors.saffronText)),
                  ])),
                  const SizedBox(height: 2),
                  Text(d.text, style: AppText.body(13, color: AppColors.label)),
                  Text('${'No listing yet'.tr} · ${timeAgo(DateTime.parse(d.lastAt))}', style: AppText.body(11, color: AppColors.grey)),
                ]),
              ),
              const SizedBox(width: 8),
              PrimaryButton('List now', height: 40, onPressed: () => context.push(d.prefillRoute)),
            ]),
          ),
        ],
        if (_items.length > 3) Align(alignment: Alignment.centerLeft, child: QuietButton(_all ? 'Show less' : 'See all {n}'.trf({'n': _items.length}), onPressed: () => setState(() => _all = !_all))),
        const SizedBox(height: 8),
        Text('Buyer names and numbers are never shared. Our team connects them with you.'.tr, style: AppText.body(11, color: AppColors.grey)),
      ]),
    );
  }
}

/// Pick the cities / localities a seller works in.
class _AreasSheet extends StatefulWidget {
  final List<Area> initial;
  const _AreasSheet({required this.initial});
  @override
  State<_AreasSheet> createState() => _AreasSheetState();
}

class _AreasSheetState extends State<_AreasSheet> {
  late final List<Area> _sel = [...widget.initial];
  late String _city = widget.initial.isNotEmpty ? widget.initial.first.city : 'kota';
  bool _busy = false;

  bool _has(String c, String l) => _sel.any((a) => a.city == c && a.locality.toLowerCase() == l.toLowerCase());

  void _toggle(String c, String l) => setState(() {
        if (_has(c, l)) {
          _sel.removeWhere((a) => a.city == c && a.locality.toLowerCase() == l.toLowerCase());
        } else {
          // Whole city replaces single areas of that city, and the other way round
          _sel.removeWhere((a) => a.city == c && (l.isEmpty || a.locality.isEmpty));
          _sel.add((city: c, locality: l));
        }
      });

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await context.read<ApiClient>().put('/seller/areas', {
        'areas': [for (final a in _sel) {'city': a.city, 'locality': a.locality}],
      });
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cities = context.watch<AppData>().cities;
    final info = cities.where((c) => c.slug == _city).firstOrNull;
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('Where do you work?'.tr, style: AppText.display(22)),
        const SizedBox(height: 4),
        Text('We tell you when people search for a place in these areas and find nothing.'.tr, style: AppText.body(13, color: AppColors.grey, height: 1.4)),
        const SizedBox(height: 14),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final c in cities)
            SelectChip(
              '${c.name.tr}${_sel.where((a) => a.city == c.slug).isNotEmpty ? ' · ${_sel.where((a) => a.city == c.slug).length}' : ''}',
              dark: true,
              selected: _city == c.slug,
              onTap: () => setState(() => _city = c.slug),
            ),
        ]),
        if (info != null) ...[
          const SizedBox(height: 14),
          OptionTile(title: 'All of {city}'.trf({'city': info.name.tr}), selected: _has(_city, ''), minHeight: 52, onTap: () => _toggle(_city, '')),
          const SizedBox(height: 12),
          SectionLabel('Or pick areas'.tr),
          const SizedBox(height: 8),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final l in info.localities) SelectChip(l, selected: _has(_city, l), onTap: () => _toggle(_city, l)),
          ]),
        ],
        const SizedBox(height: 18),
        PrimaryButton(_sel.isEmpty ? 'Save areas' : '${'Save areas'.tr} · ${_sel.length}', busy: _busy, onPressed: _save),
      ]),
    );
  }
}
