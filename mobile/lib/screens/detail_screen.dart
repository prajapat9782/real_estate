import 'package:cached_network_image/cached_network_image.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/api_client.dart';
import '../dialogs/dialogs.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../state/prefs.dart';
import '../theme.dart';
import '../utils/format.dart';
import '../widgets/ui.dart';
import '../i18n/i18n.dart';

/// 4 · Property detail: photo pager, key facts, amenities, safety tip, sticky price + contact bar.
class DetailScreen extends StatefulWidget {
  final String id;
  const DetailScreen({super.key, required this.id});
  @override
  State<DetailScreen> createState() => _DetailScreenState();
}

class _DetailScreenState extends State<DetailScreen> {
  Property? _p;
  String? _error;
  bool _saved = false;
  int _photo = 0;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _load();
    _api.post<void>('/properties/${widget.id}/view').catchError((_) {});
  }

  Future<void> _load() async {
    try {
      final p = Property.fromJson(await _api.get<Map<String, dynamic>>('/properties/${widget.id}'));
      setState(() {
        _p = p;
        _saved = p.isSaved ?? false;
        _error = null;
      });
    } on ApiException catch (e) {
      setState(() => _error = e.status == 404 ? 'This property is no longer available.'.tr : e.message);
    }
  }

  Future<void> _toggleSave() async {
    if (!context.read<AuthState>().loggedIn) {
      context.push('/welcome');
      return;
    }
    final was = _saved;
    setState(() => _saved = !was);
    try {
      if (was) {
        await _api.delete<void>('/saved/${widget.id}');
      } else {
        await _api.put<void>('/saved/${widget.id}');
        if (mounted) showToast(context, 'Saved. Find it in the Saved tab.'.tr);
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _saved = was);
      showToast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = _p;
    if (p == null) {
      return Scaffold(
        body: SafeArea(
          child: Column(children: [
            const Padding(padding: EdgeInsets.all(8), child: BackArrow()),
            Expanded(child: _error != null ? StateView(message: _error!, onRetry: _load) : const Center(child: CircularProgressIndicator(color: AppColors.teal))),
          ]),
        ),
      );
    }
    final coaching = context.watch<PrefsState>().coaching;
    final isPg = p.category == 'pg' || p.category == 'hostel';
    final facts = <(String, String)>[
      if (p.sharing != null) ('${p.sharing}', p.sharing == 1 ? 'single room' : 'per room'),
      if (p.bhk != null) ('${p.bhk}', 'BHK'),
      if (p.genderPreference != 'any') (p.genderPreference == 'male' ? 'Boys' : 'Girls', 'only'),
      if (isPg) (p.foodIncluded ? 'Yes' : 'No', 'food'),
      if (p.gateClosingTime != null) (p.gateClosingTime!, 'gate closes'),
      if (p.areaSqft != null) ('${p.areaSqft}', 'sq ft'),
      if (p.furnishing != null) (p.furnishing == 'fully' ? 'Full' : (p.furnishing == 'semi' ? 'Semi' : 'No'), 'furnished'),
      if (p.bathrooms != null) ('${p.bathrooms}', 'bathrooms'),
    ].take(4).toList();
    final extra = <(String, String)>[
      ('Type', (p.listingType == 'rent' ? '{type} for rent' : '{type} for sale').trf({'type': categoryLabel[p.category]})),
      if (p.availableFrom != null) ('Available from', p.availableFrom!),
      if (p.lockInMonths != null) ('Lock-in', '{n} months'.trf({'n': p.lockInMonths})),
      if (p.noticePeriodDays != null) ('Notice period', '{n} days'.trf({'n': p.noticePeriodDays})),
      ('Posted by', sellerLabel[p.postedAs] ?? p.postedAs),
    ];

    return Scaffold(
      body: Stack(children: [
        CustomScrollView(slivers: [
          SliverToBoxAdapter(
            child: SizedBox(
              height: 320,
              child: Stack(fit: StackFit.expand, children: [
                if (p.images.isEmpty)
                  PhotoPlaceholder(seed: p.listingNo, iconSize: 96)
                else
                  PageView.builder(
                    itemCount: p.images.length,
                    onPageChanged: (i) => setState(() => _photo = i),
                    itemBuilder: (_, i) => CachedNetworkImage(imageUrl: p.images[i].url, fit: BoxFit.cover),
                  ),
                SafeArea(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      CircleIconButton(Icons.arrow_back_ios_new_rounded, tooltip: 'Back'.tr, shadow: true, onPressed: () => context.pop()),
                      const Spacer(),
                      CircleIconButton(Icons.ios_share_rounded, tooltip: 'Share'.tr, shadow: true, onPressed: () {
                        final text = 'Check this place on RoomSetu: ${p.title}, ${p.locality} (#${p.listingNo})';
                        launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(text)}'), mode: LaunchMode.externalApplication);
                      }),
                      const SizedBox(width: 8),
                      CircleIconButton(_saved ? Icons.favorite_rounded : Icons.favorite_border_rounded, tooltip: _saved ? 'Remove from saved' : 'Save', shadow: true, onPressed: _toggleSave),
                    ]),
                  ),
                ),
                if (p.images.length > 1)
                  Positioned(right: 16, bottom: 36, child: Pill('${_photo + 1} / ${p.images.length} photos', bg: const Color(0xBF111827), fg: Colors.white)),
              ]),
            ),
          ),
          SliverToBoxAdapter(
            child: Transform.translate(
              offset: const Offset(0, -24),
              child: Container(
                decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
                padding: const EdgeInsets.fromLTRB(20, 22, 20, 120),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Wrap(spacing: 6, runSpacing: 6, children: [
                    if (p.sellerVerified) const Pill.teal('Verified'),
                    if (p.noBrokerage) const Pill.green('No brokerage'),
                    Pill('#${p.listingNo}'),
                  ]),
                  const SizedBox(height: 10),
                  Text(p.title, style: AppText.display(24, height: 1.2)),
                  const SizedBox(height: 8),
                  Wrap(crossAxisAlignment: WrapCrossAlignment.center, spacing: 6, runSpacing: 6, children: [
                    const Icon(Icons.place_outlined, size: 16, color: AppColors.grey),
                    Text('${p.locality}, ${cityName(p.city)}', style: AppText.body(14, color: AppColors.grey)),
                    if (coaching != null) Pill.saffron('{km} from {place}'.trf({'km': formatKm(distanceKm(coaching.lat, coaching.lng, p.lat, p.lng)), 'place': coaching.name})),
                  ]),
                  if (facts.isNotEmpty) ...[
                    const SizedBox(height: 20),
                    Row(children: [
                      for (var i = 0; i < facts.length; i++) ...[
                        if (i > 0) const SizedBox(width: 8),
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 4),
                            decoration: BoxDecoration(borderRadius: BorderRadius.circular(14), border: Border.all(color: AppColors.line)),
                            child: Column(children: [
                              Text(facts[i].$1.tr, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.display(16)),
                              const SizedBox(height: 4),
                              Text(facts[i].$2.tr, style: AppText.body(11, weight: FontWeight.w500, color: AppColors.grey)),
                            ]),
                          ),
                        ),
                      ],
                    ]),
                  ],
                  if (p.amenities.isNotEmpty) ...[
                    const SizedBox(height: 22),
                    Text('What you get'.tr, style: AppText.body(15, weight: FontWeight.w600)),
                    const SizedBox(height: 10),
                    Wrap(spacing: 8, runSpacing: 8, children: [
                      for (final a in p.amenities)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                          decoration: BoxDecoration(color: AppColors.ground, borderRadius: BorderRadius.circular(10)),
                          child: Row(mainAxisSize: MainAxisSize.min, children: [
                            const Icon(Icons.check_rounded, size: 15, color: AppColors.teal),
                            const SizedBox(width: 6),
                            Text(amenityLabel[a] ?? a, style: AppText.body(13, color: AppColors.label)),
                          ]),
                        ),
                    ]),
                  ],
                  if (p.tags.isNotEmpty) ...[
                    const SizedBox(height: 22),
                    Text('Highlights'.tr, style: AppText.body(15, weight: FontWeight.w600)),
                    const SizedBox(height: 10),
                    Wrap(spacing: 8, runSpacing: 8, children: [
                      for (final tag in p.tags)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                          decoration: BoxDecoration(color: AppColors.tealSoft, borderRadius: BorderRadius.circular(999), border: Border.all(color: AppColors.tealLine)),
                          child: Row(mainAxisSize: MainAxisSize.min, children: [
                            const Icon(Icons.sell_outlined, size: 14, color: AppColors.tealDeep),
                            const SizedBox(width: 6),
                            Text(tag.tr, style: AppText.body(13, weight: FontWeight.w500, color: AppColors.tealDeep)),
                          ]),
                        ),
                    ]),
                  ],
                  if (p.requirements.isNotEmpty || (p.requirementsNote ?? '').isNotEmpty) ...[
                    const SizedBox(height: 22),
                    _RequirementsCard(p: p),
                  ],
                  if (p.description != null && p.description!.trim().isNotEmpty) ...[
                    const SizedBox(height: 22),
                    Text('About'.tr, style: AppText.body(15, weight: FontWeight.w600)),
                    const SizedBox(height: 8),
                    Text(p.description!, style: AppText.body(14, color: AppColors.label, height: 1.55)),
                  ],
                  const SizedBox(height: 22),
                  for (final (k, v) in extra)
                    Container(
                      constraints: const BoxConstraints(minHeight: 44),
                      decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: AppColors.hairline))),
                      child: Row(children: [
                        Expanded(child: Text(k.tr, style: AppText.body(14, color: AppColors.grey))),
                        Text(v, style: AppText.body(14, weight: FontWeight.w600)),
                      ]),
                    ),
                  const SizedBox(height: 18),
                  Material(
                    color: AppColors.tealTint,
                    borderRadius: BorderRadius.circular(16),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: () => launchUrl(Uri.parse('https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}'), mode: LaunchMode.externalApplication),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Row(children: [
                          const Icon(Icons.map_outlined, color: AppColors.teal),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              p.nearbyLandmarks.isEmpty ? 'See on map'.tr : 'Near {place}'.trf({'place': p.nearbyLandmarks.join(', ')}),
                              style: AppText.body(14, weight: FontWeight.w600, color: AppColors.tealDeep),
                            ),
                          ),
                          const Icon(Icons.open_in_new_rounded, size: 18, color: AppColors.tealDark),
                        ]),
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  const InfoBox('Visit before paying anything. Our team never asks for money on a call.', icon: Icons.shield_outlined, warning: true),
                ]),
              ),
            ),
          ),
        ]),
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          child: Container(
            decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: AppColors.line))),
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: SafeArea(
              top: false,
              child: Row(children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                    Text.rich(TextSpan(children: [
                      TextSpan(text: formatPrice(p.price), style: AppText.display(20)),
                      TextSpan(text: priceSuffix(p.priceUnit), style: AppText.body(12, color: AppColors.grey)),
                    ])),
                    Text(p.deposit > 0 ? 'Deposit {amount}'.trf({'amount': formatPrice(p.deposit)}) : (p.priceNegotiable ? 'Negotiable' : 'No deposit').tr, style: AppText.body(12, color: AppColors.grey)),
                  ]),
                ),
                SizedBox(
                  width: 52,
                  height: 52,
                  child: OutlinedButton(
                    onPressed: () => showContactSheet(context, p),
                    style: OutlinedButton.styleFrom(
                      padding: EdgeInsets.zero,
                      side: const BorderSide(color: AppColors.teal, width: 1.5),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                    child: Icon(Icons.chat_bubble_outline_rounded, color: AppColors.teal, semanticLabel: 'WhatsApp support'.tr),
                  ),
                ),
                const SizedBox(width: 10),
                PrimaryButton('Call support', icon: Icons.call_outlined, onPressed: () => showContactSheet(context, p)),
              ]),
            ),
          ),
        ),
      ]),
    );
  }
}


/// Owner's requirements: documents to bring and house rules.
class _RequirementsCard extends StatelessWidget {
  final Property p;
  const _RequirementsCard({required this.p});

  @override
  Widget build(BuildContext context) {
    Widget group(String g, String title, IconData icon) {
      final list = requirementList.where((r) => r.$3 == g && p.requirements.contains(r.$1)).toList();
      if (list.isEmpty) return const SizedBox.shrink();
      return Padding(
        padding: const EdgeInsets.only(top: 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SectionLabel(title),
          const SizedBox(height: 4),
          for (final r in list)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(children: [
                Icon(icon, size: 16, color: AppColors.teal),
                const SizedBox(width: 10),
                Expanded(child: Text(r.$2.tr, style: AppText.body(14, color: AppColors.label))),
              ]),
            ),
        ]),
      );
    }

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: AppColors.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(color: AppColors.saffronTint, borderRadius: BorderRadius.circular(10)),
            child: const Icon(Icons.assignment_outlined, size: 19, color: AppColors.saffronText),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text("Owner's requirements".tr, style: AppText.body(15, weight: FontWeight.w600)),
              Text('Keep these ready before your visit'.tr, style: AppText.body(12, color: AppColors.grey)),
            ]),
          ),
        ]),
        group('docs', 'Documents', Icons.description_outlined),
        group('rules', 'House rules', Icons.check_rounded),
        if ((p.requirementsNote ?? '').isNotEmpty) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: AppColors.ground, borderRadius: BorderRadius.circular(12)),
            child: Text(p.requirementsNote!, style: AppText.body(14, color: AppColors.label, height: 1.45)),
          ),
        ],
      ]),
    );
  }
}
