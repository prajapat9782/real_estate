import 'package:cached_network_image/cached_network_image.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../utils/format.dart';
import '../widgets/property_card.dart';

class SellerScreen extends StatefulWidget {
  const SellerScreen({super.key});

  @override
  State<SellerScreen> createState() => _SellerScreenState();
}

class _SellerScreenState extends State<SellerScreen> {
  List<Property>? _items;
  String? _error;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    if (context.read<AuthState>().user?.isSeller ?? false) _load();
  }

  Future<void> _load() async {
    try {
      final res = Paginated.fromJson(await _api.get<Map<String, dynamic>>('/properties/mine', query: {'limit': 50}), Property.fromJson);
      setState(() {
        _items = res.items;
        _error = null;
      });
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthState>().user;
    if (user == null) return const SizedBox.shrink();
    if (!user.isSeller) return _BecomeSeller(onDone: _load);

    final items = _items;
    return Scaffold(
      appBar: AppBar(title: const Text('My listings')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () async {
          await context.push('/seller/new');
          _load();
        },
        icon: const Icon(Icons.add),
        label: const Text('Add property'),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _error != null
            ? ListView(children: [StateView(message: _error!, onRetry: _load)])
            : items == null
                ? const Center(child: CircularProgressIndicator())
                : items.isEmpty
                    ? ListView(children: const [StateView(message: 'No listings yet. Add your first property.', icon: Icons.home_work_outlined)])
                    : ListView.builder(
                        padding: const EdgeInsets.only(bottom: 96),
                        itemCount: items.length,
                        itemBuilder: (_, i) => _ListingTile(p: items[i], onChanged: _load),
                      ),
      ),
    );
  }
}

class _BecomeSeller extends StatelessWidget {
  final VoidCallback onDone;
  const _BecomeSeller({required this.onDone});

  static const _types = [
    ('owner', 'Owner', 'I own the flat / house / room'),
    ('pg_owner', 'PG / Hostel owner', 'I run a PG or hostel'),
    ('broker', 'Broker / Agent', 'I list properties for others'),
    ('builder', 'Builder', 'I sell units in my project'),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('List your property')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text('Tell us who you are. Every listing is checked by our team before it goes live.'),
          const SizedBox(height: 12),
          for (final t in _types)
            Card(
              child: ListTile(
                title: Text(t.$2),
                subtitle: Text(t.$3),
                trailing: const Icon(Icons.chevron_right),
                onTap: () async {
                  await context.read<AuthState>().becomeSeller(t.$1);
                  onDone();
                },
              ),
            ),
        ],
      ),
    );
  }
}

class _ListingTile extends StatelessWidget {
  final Property p;
  final VoidCallback onChanged;
  const _ListingTile({required this.p, required this.onChanged});

  Color _statusColor() => switch (p.status) {
        'active' => Colors.green,
        'pending' => Colors.orange,
        'rejected' => Colors.red,
        'rented' || 'sold' => Colors.blue,
        _ => Colors.grey,
      };

  Future<void> _act(BuildContext context, Future<void> Function() fn) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      await fn();
      onChanged();
    } on ApiException catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final api = context.read<ApiClient>();
    Future<void> setStatus(String s) => api.patch<void>('/properties/${p.id}/status', {'status': s});

    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: SizedBox(
                  width: 88,
                  height: 66,
                  child: p.images.isEmpty
                      ? Container(color: Colors.grey.shade200, child: const Icon(Icons.add_a_photo_outlined))
                      : CachedNetworkImage(imageUrl: p.images.first.thumbUrl, fit: BoxFit.cover),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                      decoration: BoxDecoration(color: _statusColor().withValues(alpha: 0.12), borderRadius: BorderRadius.circular(4)),
                      child: Text(statusLabel[p.status] ?? p.status ?? '', style: TextStyle(fontSize: 12, color: _statusColor())),
                    ),
                    const SizedBox(width: 6),
                    Text('#${p.listingNo}', style: const TextStyle(fontSize: 12, color: Colors.grey)),
                  ]),
                  const SizedBox(height: 4),
                  Text(p.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
                  Text('${formatPrice(p.price)}${priceSuffix(p.priceUnit)} · ${p.locality}', style: const TextStyle(fontSize: 13)),
                ]),
              ),
            ]),
            if (p.status == 'rejected' && p.rejectionReason != null)
              Padding(padding: const EdgeInsets.only(top: 8), child: Text('Admin note: ${p.rejectionReason}', style: const TextStyle(color: Colors.red))),
            const SizedBox(height: 8),
            Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
              _Stat(Icons.visibility_outlined, p.viewsCount ?? 0, 'views'),
              _Stat(Icons.favorite_border, p.savesCount ?? 0, 'saves'),
              _Stat(Icons.call_outlined, p.enquiriesCount ?? 0, 'enquiries'),
            ]),
            const Divider(),
            Wrap(spacing: 4, children: [
              TextButton(
                onPressed: () async {
                  await context.push('/seller/${p.id}/edit');
                  onChanged();
                },
                child: const Text('Edit / photos'),
              ),
              if (p.status == 'active') TextButton(onPressed: () => _act(context, () => setStatus('paused')), child: const Text('Pause')),
              if ((p.status == 'paused' || p.status == 'rented') && p.approvedAt != null)
                TextButton(onPressed: () => _act(context, () => setStatus('active')), child: const Text('Make live')),
              if (p.status == 'active' || p.status == 'paused')
                TextButton(
                  onPressed: () => _act(context, () => setStatus(p.listingType == 'rent' ? 'rented' : 'sold')),
                  child: Text('Mark ${p.listingType == 'rent' ? 'rented' : 'sold'}'),
                ),
              TextButton(
                style: TextButton.styleFrom(foregroundColor: Colors.red),
                onPressed: () async {
                  final ok = await showDialog<bool>(
                    context: context,
                    builder: (c) => AlertDialog(
                      title: const Text('Delete listing?'),
                      content: const Text('This cannot be undone.'),
                      actions: [
                        TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
                        TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Delete')),
                      ],
                    ),
                  );
                  if (ok == true && context.mounted) await _act(context, () => api.delete<void>('/properties/${p.id}'));
                },
                child: const Text('Delete'),
              ),
            ]),
          ],
        ),
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  final IconData icon;
  final int value;
  final String label;
  const _Stat(this.icon, this.value, this.label);

  @override
  Widget build(BuildContext context) => Row(children: [
        Icon(icon, size: 16, color: Colors.grey),
        const SizedBox(width: 4),
        Text('$value $label', style: const TextStyle(fontSize: 13)),
      ]);
}
