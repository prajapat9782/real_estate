import 'package:cached_network_image/cached_network_image.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../utils/format.dart';
import '../widgets/property_card.dart';

class PropertyDetailScreen extends StatefulWidget {
  final String id;
  const PropertyDetailScreen({super.key, required this.id});

  @override
  State<PropertyDetailScreen> createState() => _PropertyDetailScreenState();
}

class _PropertyDetailScreenState extends State<PropertyDetailScreen> {
  Property? _p;
  String? _error;
  bool _saved = false;
  int _photo = 0;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _load();
    // Count the view (once per viewer per day on the server).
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
      setState(() => _error = e.status == 404 ? 'This property is no longer available.' : e.message);
    }
  }

  bool _requireLogin() {
    if (context.read<AuthState>().loggedIn) return true;
    context.push('/login?next=${Uri.encodeComponent('/property/${widget.id}')}').then((_) => _load());
    return false;
  }

  Future<void> _toggleSave() async {
    if (!_requireLogin()) return;
    final was = _saved;
    setState(() => _saved = !was);
    try {
      if (was) {
        await _api.delete<void>('/saved/${widget.id}');
      } else {
        await _api.put<void>('/saved/${widget.id}');
      }
    } on ApiException catch (e) {
      setState(() => _saved = was);
      _toast(e.message);
    }
  }

  Future<void> _contact(String channel) async {
    if (!_requireLogin()) return;
    try {
      final res = await _api.post<Map<String, dynamic>>('/enquiries', {'propertyId': widget.id, 'channel': channel});
      final uri = channel == 'whatsapp' ? Uri.parse(res['whatsappUrl'] as String) : Uri(scheme: 'tel', path: res['supportPhone'] as String);
      if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) _toast('Could not open ${channel == 'call' ? 'dialer' : 'WhatsApp'}');
    } on ApiException catch (e) {
      _toast(e.message);
    }
  }

  void _toast(String msg) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));

  @override
  Widget build(BuildContext context) {
    final p = _p;
    if (p == null) {
      return Scaffold(
        appBar: AppBar(),
        body: _error != null ? StateView(message: _error!, onRetry: _load) : const Center(child: CircularProgressIndicator()),
      );
    }
    final theme = Theme.of(context);

    final facts = <(String, String?)>[
      ('Type', '${categoryLabel[p.category]} for ${p.listingType}'),
      ('BHK', p.bhk?.toString()),
      ('Sharing', p.sharing == null ? null : (p.sharing == 1 ? 'Single' : '${p.sharing} per room')),
      ('Total beds', p.totalBeds?.toString()),
      ('Bathrooms', p.bathrooms?.toString()),
      ('Area', p.areaSqft == null ? null : '${p.areaSqft} sq ft'),
      ('Furnishing', p.furnishing),
      ('For', p.genderPreference == 'any' ? 'Anyone' : (p.genderPreference == 'male' ? 'Boys / Men' : 'Girls / Women')),
      ('Food', (p.category == 'pg' || p.category == 'hostel') ? (p.foodIncluded ? 'Included' : 'Not included') : null),
      ('Gate closes', p.gateClosingTime),
      ('Available from', p.availableFrom),
      ('Lock-in', p.lockInMonths == null ? null : '${p.lockInMonths} months'),
      ('Notice', p.noticePeriodDays == null ? null : '${p.noticePeriodDays} days'),
      ('Deposit', p.deposit > 0 ? formatPrice(p.deposit) : null),
      ('Brokerage', p.brokerage > 0 ? formatPrice(p.brokerage) : 'None'),
      ('Posted by', sellerLabel[p.postedAs] ?? p.postedAs),
    ].where((f) => f.$2 != null).toList();

    return Scaffold(
      body: CustomScrollView(
        slivers: [
          SliverAppBar(
            expandedHeight: 280,
            pinned: true,
            actions: [
              IconButton(onPressed: _toggleSave, icon: Icon(_saved ? Icons.favorite : Icons.favorite_border, color: _saved ? Colors.red : null)),
            ],
            flexibleSpace: FlexibleSpaceBar(
              background: p.images.isEmpty
                  ? Container(color: Colors.grey.shade200)
                  : Stack(fit: StackFit.expand, children: [
                      PageView.builder(
                        itemCount: p.images.length,
                        onPageChanged: (i) => setState(() => _photo = i),
                        itemBuilder: (_, i) => CachedNetworkImage(imageUrl: p.images[i].url, fit: BoxFit.cover),
                      ),
                      Positioned(
                        right: 12,
                        bottom: 12,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(color: Colors.black54, borderRadius: BorderRadius.circular(8)),
                          child: Text('${_photo + 1}/${p.images.length}', style: const TextStyle(color: Colors.white)),
                        ),
                      ),
                    ]),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.all(16),
            sliver: SliverList.list(children: [
              Text('Listing #${p.listingNo}', style: theme.textTheme.bodySmall),
              Text(p.title, style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold)),
              const SizedBox(height: 4),
              Text('${p.locality}, ${cityName(p.city)}${p.address != null ? ' · ${p.address}' : ''}'),
              const SizedBox(height: 8),
              Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                Text(formatPrice(p.price), style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold)),
                Text(priceSuffix(p.priceUnit)),
                if (p.priceNegotiable) const Text('  · Negotiable'),
              ]),
              const SizedBox(height: 8),
              Wrap(spacing: 6, children: [
                if (p.sellerVerified) Chip(label: const Text('✓ Verified seller'), backgroundColor: Colors.blue.shade50),
                if (p.noBrokerage) Chip(label: const Text('No brokerage'), backgroundColor: Colors.green.shade50),
              ]),
              const Divider(height: 32),
              Text('Details', style: theme.textTheme.titleMedium),
              const SizedBox(height: 8),
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                childAspectRatio: 3.2,
                children: [
                  for (final f in facts)
                    Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(f.$1, style: theme.textTheme.bodySmall?.copyWith(color: Colors.grey)),
                      Text(f.$2!, style: const TextStyle(fontWeight: FontWeight.w500)),
                    ]),
                ],
              ),
              if (p.amenities.isNotEmpty) ...[
                const Divider(height: 32),
                Text('Amenities', style: theme.textTheme.titleMedium),
                const SizedBox(height: 8),
                Wrap(spacing: 6, runSpacing: 6, children: p.amenities.map((a) => Chip(label: Text(amenityLabel[a] ?? a))).toList()),
              ],
              if (p.description != null) ...[
                const Divider(height: 32),
                Text('About', style: theme.textTheme.titleMedium),
                const SizedBox(height: 8),
                Text(p.description!),
              ],
              const Divider(height: 32),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.map_outlined),
                title: Text(p.nearbyLandmarks.isEmpty ? 'See on map' : 'Near ${p.nearbyLandmarks.join(', ')}'),
                trailing: const Icon(Icons.open_in_new),
                onTap: () => launchUrl(Uri.parse('https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}'), mode: LaunchMode.externalApplication),
              ),
              Container(
                margin: const EdgeInsets.only(top: 12),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: Colors.amber.shade50, borderRadius: BorderRadius.circular(8)),
                child: const Text('Stay safe: visit the property before paying anything. Our support team will never ask for payment over a call.', style: TextStyle(fontSize: 12)),
              ),
              const SizedBox(height: 100),
            ]),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
          child: Row(children: [
            Expanded(child: FilledButton.icon(onPressed: () => _contact('call'), icon: const Icon(Icons.call), label: const Text('Call support'))),
            const SizedBox(width: 8),
            Expanded(
              child: FilledButton.icon(
                style: FilledButton.styleFrom(backgroundColor: Colors.green.shade600),
                onPressed: () => _contact('whatsapp'),
                icon: const Icon(Icons.chat),
                label: const Text('WhatsApp'),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}
