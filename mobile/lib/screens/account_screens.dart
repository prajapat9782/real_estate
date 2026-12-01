import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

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
import 'map_picker.dart';
import '../i18n/i18n.dart';

// ================================================================ 5 · Saved

class SavedScreen extends StatefulWidget {
  const SavedScreen({super.key});
  @override
  State<SavedScreen> createState() => _SavedScreenState();
}

class _SavedScreenState extends State<SavedScreen> {
  List<({Property p, bool available})>? _items;
  String? _error;
  String _tab = 'all';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await context.read<ApiClient>().get<Map<String, dynamic>>('/saved', query: {'limit': 50});
      setState(() {
        _items = (res['items'] as List)
            .map((e) => (p: Property.fromJson(e['property'] as Map<String, dynamic>), available: e['available'] as bool))
            .toList();
        _error = null;
      });
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    final avail = items?.where((i) => i.available).length ?? 0;
    final gone = (items?.length ?? 0) - avail;
    final shown = items?.where((i) => _tab == 'all' || (_tab == 'available') == i.available).toList();
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          color: AppColors.teal,
          onRefresh: _load,
          child: ListView(padding: const EdgeInsets.fromLTRB(16, 20, 16, 24), children: [
            ScreenTitle('Saved', subtitle: items == null ? null : '${items.length} ${items.length == 1 ? 'place' : 'places'} you liked'),
            const SizedBox(height: 16),
            Row(children: [
              SelectChip('All · ${items?.length ?? 0}', dark: true, selected: _tab == 'all', onTap: () => setState(() => _tab = 'all')),
              const SizedBox(width: 8),
              SelectChip('Available · $avail', dark: true, selected: _tab == 'available', onTap: () => setState(() => _tab = 'available')),
              const SizedBox(width: 8),
              SelectChip('Gone · $gone', dark: true, selected: _tab == 'gone', onTap: () => setState(() => _tab = 'gone')),
            ]),
            const SizedBox(height: 16),
            if (_error != null)
              StateView(message: _error!, icon: Icons.wifi_off_rounded, onRetry: _load)
            else if (shown == null)
              const Padding(padding: EdgeInsets.all(40), child: Center(child: CircularProgressIndicator(color: AppColors.teal)))
            else if (shown.isEmpty)
              StateView(
                message: _tab == 'gone' ? 'Nothing here. Places you saved that get rented will show up here.' : 'Nothing saved yet. Tap the heart on any place to keep it here.',
                icon: Icons.favorite_border_rounded,
                onRetry: _tab == 'gone' ? null : () => context.go('/'),
                retryLabel: 'Find places',
              )
            else
              for (final it in shown)
                Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: it.available
                      ? PropertyCard(p: it.p, onSavedChanged: (saved) => saved ? null : _load())
                      : _GoneRow(p: it.p, onRemove: () async {
                          await context.read<ApiClient>().delete<void>('/saved/${it.p.id}');
                          _load();
                        }),
                ),
          ]),
        ),
      ),
    );
  }
}

class _GoneRow extends StatelessWidget {
  final Property p;
  final VoidCallback onRemove;
  const _GoneRow({required this.p, required this.onRemove});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
        child: Row(children: [
          ClipRRect(borderRadius: BorderRadius.circular(12), child: const SizedBox(width: 64, height: 64, child: PhotoPlaceholder(seed: 2, iconSize: 28))),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(p.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(15, weight: FontWeight.w600, color: AppColors.grey).copyWith(decoration: TextDecoration.lineThrough)),
              Text('${cityName(p.city)} · ${formatPrice(p.price)}${shortSuffix(p.priceUnit)}', style: AppText.body(13, color: AppColors.grey)),
              const SizedBox(height: 4),
              Pill(p.listingType == 'rent' ? 'Rented out' : 'No longer available', size: 11),
            ]),
          ),
          IconButton(tooltip: 'Remove'.tr, onPressed: onRemove, icon: const Icon(Icons.close_rounded, color: AppColors.greyLight)),
        ]),
      );
}

// ================================================================ 13 · My enquiries

/// Saved searches: we notify the user when a matching place is listed.
class AlertsScreen extends StatefulWidget {
  const AlertsScreen({super.key});
  @override
  State<AlertsScreen> createState() => _AlertsScreenState();
}

class _AlertsScreenState extends State<AlertsScreen> {
  List<SearchAlert>? _items;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await context.read<ApiClient>().get<List<dynamic>>('/search/alerts');
      setState(() => _items = list.map((e) => SearchAlert.fromJson(e as Map<String, dynamic>)).toList());
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    }
  }

  Future<void> _remove(SearchAlert a) async {
    setState(() => _items?.remove(a));
    try {
      await context.read<ApiClient>().delete('/search/alerts/${a.id}');
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
      _load();
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: RefreshIndicator(
            color: AppColors.teal,
            onRefresh: _load,
            child: ListView(padding: const EdgeInsets.fromLTRB(8, 8, 16, 24), children: [
              const BackArrow(),
              Padding(
                padding: const EdgeInsets.fromLTRB(8, 8, 0, 18),
                child: ScreenTitle('My alerts', subtitle: 'We tell you as soon as a place matching these searches is listed.'.tr),
              ),
              if (_error != null)
                StateView(message: _error!, onRetry: _load)
              else if (_items == null)
                const Padding(padding: EdgeInsets.all(40), child: Center(child: CircularProgressIndicator(color: AppColors.teal)))
              else if (_items!.isEmpty)
                StateView(message: 'No alerts yet. When a search finds nothing, tap "Tell me when available".'.tr, icon: Icons.notifications_active_outlined, onRetry: () => context.go('/'), retryLabel: 'Find places')
              else
                for (final a in _items!)
                  Padding(
                    padding: const EdgeInsets.only(left: 8, bottom: 10),
                    child: Container(
                      padding: const EdgeInsets.fromLTRB(14, 12, 6, 12),
                      decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
                      child: Row(children: [
                        Container(
                          width: 42,
                          height: 42,
                          decoration: BoxDecoration(color: AppColors.tealTint, borderRadius: BorderRadius.circular(12)),
                          child: const Icon(Icons.notifications_active_outlined, color: AppColors.teal, size: 21),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(a.label, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(15, weight: FontWeight.w600)),
                            const SizedBox(height: 2),
                            Text(a.lastNotifiedAt != null ? 'Last match {when}'.trf({'when': timeAgo(a.lastNotifiedAt!)}) : 'No match yet'.tr,
                                style: AppText.body(12, color: AppColors.grey)),
                          ]),
                        ),
                        CircleIconButton(Icons.search_rounded, tooltip: 'Open search', onPressed: () => context.push('/results', extra: SearchFilters.fromParams(a.params))),
                        CircleIconButton(Icons.delete_outline_rounded, tooltip: 'Delete alert', iconColor: AppColors.red, onPressed: () => _remove(a)),
                      ]),
                    ),
                  ),
            ]),
          ),
        ),
      );
}

class EnquiriesScreen extends StatefulWidget {
  const EnquiriesScreen({super.key});
  @override
  State<EnquiriesScreen> createState() => _EnquiriesScreenState();
}

class _EnquiriesScreenState extends State<EnquiriesScreen> {
  List<Enquiry>? _items;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = Paginated.fromJson(await context.read<ApiClient>().get<Map<String, dynamic>>('/enquiries/mine', query: {'limit': 50}), Enquiry.fromJson);
      setState(() => _items = res.items);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: RefreshIndicator(
            color: AppColors.teal,
            onRefresh: _load,
            child: ListView(padding: const EdgeInsets.fromLTRB(8, 8, 16, 24), children: [
              const BackArrow(),
              Padding(
                padding: EdgeInsets.fromLTRB(8, 8, 0, 18),
                child: ScreenTitle('My enquiries', subtitle: 'Places you asked our support team about.'.tr),
              ),
              if (_error != null)
                StateView(message: _error!, onRetry: _load)
              else if (_items == null)
                const Padding(padding: EdgeInsets.all(40), child: Center(child: CircularProgressIndicator(color: AppColors.teal)))
              else if (_items!.isEmpty)
                StateView(message: 'No enquiries yet. Tap "Call support" on any property and we will help you.'.tr, icon: Icons.chat_bubble_outline_rounded, onRetry: () => context.go('/'), retryLabel: 'Find places')
              else
                for (final e in _items!) Padding(padding: const EdgeInsets.only(left: 8, bottom: 12), child: _EnquiryCard(e: e)),
            ]),
          ),
        ),
      );
}

class _EnquiryCard extends StatelessWidget {
  final Enquiry e;
  const _EnquiryCard({required this.e});

  @override
  Widget build(BuildContext context) {
    final (label, chip) = switch (e.status) {
      'visit_scheduled' => ('Visit fixed', const Pill.teal('Visit fixed', size: 11)),
      'contacted' => ('Called', const Pill('Called', size: 11)),
      'closed' => ('Closed', const Pill('Closed', size: 11)),
      _ => ('New', const Pill.saffronTint('New', size: 11)),
    };
    return Material(
      color: Colors.white,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: AppColors.line)),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: e.propertyId == null ? null : () => context.push('/property/${e.propertyId}'),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(children: [
              ClipRRect(borderRadius: BorderRadius.circular(12), child: SizedBox(width: 52, height: 52, child: PhotoPlaceholder(seed: e.listingNo ?? 0, iconSize: 24))),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(e.propertyTitle ?? 'Property'.tr, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(15, weight: FontWeight.w600)),
                  Text('#${e.listingNo ?? '-'} · ${e.locality ?? ''} · ${timeAgo(e.createdAt)}', style: AppText.body(12, color: AppColors.grey)),
                ]),
              ),
              Semantics(label: '{label}'.trf({'label': label.tr}), child: chip),
            ]),
            const SizedBox(height: 12),
            Row(children: [
              for (var i = 0; i < 3; i++) ...[
                if (i > 0) const SizedBox(width: 6),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Container(height: 4, decoration: BoxDecoration(color: i < e.stage ? AppColors.teal : AppColors.line, borderRadius: BorderRadius.circular(999))),
                    const SizedBox(height: 6),
                    Text(const ['Asked', 'Support called', 'Visit'][i].tr,
                        style: AppText.body(11, weight: FontWeight.w600, color: i < e.stage ? AppColors.midnight : AppColors.greyMid)),
                  ]),
                ),
              ],
            ]),
          ]),
        ),
      ),
    );
  }
}

// ================================================================ 14 · Notifications

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});
  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<AppNotification>? _items;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await context.read<ApiClient>().get<Map<String, dynamic>>('/notifications', query: {'limit': 50});
      setState(() => _items = (res['items'] as List).map((e) => AppNotification.fromJson(e as Map<String, dynamic>)).toList());
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    }
  }

  Future<void> _readAll() async {
    await context.read<ApiClient>().post<void>('/notifications/read-all');
    if (!mounted) return;
    context.read<AppData>().clearUnread();
    _load();
  }

  void _open(AppNotification n) {
    final id = n.data['propertyId'] as String?;
    final route = n.data['route'];
    if (route is String && route.startsWith('/')) {
      // admin broadcast, area demand…; tabs are switched to, other screens open on top
      const ['/', '/saved', '/seller', '/profile'].contains(route) ? context.go(route) : context.push(route);
    } else if (n.type.startsWith('listing_')) {
      context.go('/seller');
    } else if (id != null) {
      context.push('/property/$id');
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    final today = items?.where((n) => DateTime.now().difference(n.createdAt).inHours < 24).toList() ?? [];
    final earlier = items?.where((n) => DateTime.now().difference(n.createdAt).inHours >= 24).toList() ?? [];
    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          color: AppColors.teal,
          onRefresh: _load,
          child: ListView(padding: const EdgeInsets.fromLTRB(8, 8, 16, 24), children: [
            Row(children: [
              const Expanded(child: BackArrow()),
              if (items != null && items.any((n) => !n.read)) QuietButton('Mark all read', onPressed: _readAll),
            ]),
            const Padding(padding: EdgeInsets.fromLTRB(8, 8, 0, 8), child: ScreenTitle('Notifications')),
            if (_error != null)
              StateView(message: _error!, onRetry: _load)
            else if (items == null)
              const Padding(padding: EdgeInsets.all(40), child: Center(child: CircularProgressIndicator(color: AppColors.teal)))
            else if (items.isEmpty)
              const StateView(message: "You're all caught up. We'll tell you when your listing goes live or support replies.", icon: Icons.notifications_none_rounded)
            else ...[
              if (today.isNotEmpty) ...[const Padding(padding: EdgeInsets.fromLTRB(8, 12, 0, 0), child: SectionLabel('Today')), for (final n in today) _NotificationTile(n: n, onTap: () => _open(n))],
              if (earlier.isNotEmpty) ...[const Padding(padding: EdgeInsets.fromLTRB(8, 12, 0, 0), child: SectionLabel('Earlier')), for (final n in earlier) _NotificationTile(n: n, onTap: () => _open(n))],
            ],
          ]),
        ),
      ),
    );
  }
}

class _NotificationTile extends StatelessWidget {
  final AppNotification n;
  final VoidCallback onTap;
  const _NotificationTile({required this.n, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final (icon, bg, fg) = switch (n.type) {
      'listing_approved' => (Icons.check_rounded, AppColors.tealTint, AppColors.teal),
      'listing_rejected' => (Icons.edit_note_rounded, AppColors.saffronTint, AppColors.saffronText),
      'search_alert' => (Icons.notifications_active_rounded, AppColors.saffron, AppColors.midnight),
      'area_demand' => (Icons.groups_rounded, AppColors.saffronTint, AppColors.saffronText),
      'broadcast' => (Icons.campaign_rounded, AppColors.tealTint, AppColors.teal),
      _ => (Icons.notifications_none_rounded, AppColors.fill, AppColors.midnight),
    };
    return Padding(
      padding: const EdgeInsets.only(left: 8, bottom: 6),
      child: Material(
        color: n.read ? Colors.white : AppColors.tealSoft,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(width: 44, height: 44, decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(14)), child: Icon(icon, color: fg, size: 21)),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(n.title, style: AppText.body(14, weight: FontWeight.w600)),
                  const SizedBox(height: 3),
                  Text(n.body, style: AppText.body(13, color: AppColors.grey, height: 1.4)),
                  const SizedBox(height: 3),
                  Text(timeAgo(n.createdAt), style: AppText.body(12, color: AppColors.greyMid)),
                ]),
              ),
              if (!n.read)
                Container(margin: const EdgeInsets.only(top: 6), width: 8, height: 8, decoration: const BoxDecoration(color: AppColors.teal, shape: BoxShape.circle)),
            ]),
          ),
        ),
      ),
    );
  }
}

// ================================================================ 8 · Profile

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthState>().user;
    final unread = context.watch<AppData>().unread;
    final lang = context.watch<PrefsState>().language;
    if (user == null) return const SizedBox.shrink();
    final roleLabels = [
      if (user.roles.contains('buyer')) const Pill.teal('Buyer', size: 11),
      for (final r in user.mySellerRoles) Pill.saffronTint(sellerLabel[r] ?? r, size: 11),
      if (user.roles.contains('admin')) const Pill('Admin', size: 11),
    ];
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 20, 16, 24), children: [
          const ScreenTitle('Profile'),
          const SizedBox(height: 20),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
            child: Row(children: [
              CircleAvatar(radius: 28, backgroundColor: AppColors.teal, child: Text(initials(user.name, user.phone), style: AppText.display(20, color: Colors.white))),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(user.name ?? 'Add your name'.tr, style: AppText.body(17, weight: FontWeight.w600, color: user.name == null ? AppColors.grey : AppColors.midnight)),
                  Text(prettyPhone(user.phone), style: AppText.body(13, color: AppColors.grey)),
                  const SizedBox(height: 6),
                  Wrap(spacing: 6, runSpacing: 6, children: roleLabels),
                ]),
              ),
              CircleIconButton(Icons.edit_outlined, tooltip: 'Edit profile'.tr, outlined: true, onPressed: () => context.push('/profile/edit')),
            ]),
          ),
          const SizedBox(height: 22),
          const SectionLabel('Activity'),
          _MenuRow(icon: Icons.chat_bubble_outline_rounded, label: 'My enquiries'.tr, onTap: () => context.push('/enquiries')),
          _MenuRow(icon: Icons.notifications_active_outlined, label: 'My alerts'.tr, onTap: () => context.push('/alerts')),
          _MenuRow(icon: Icons.notifications_none_rounded, label: 'Notifications'.tr, value: unread > 0 ? '{n} new'.trf({'n': unread}) : null, onTap: () => context.push('/notifications')),
          if (!user.isSeller) _MenuRow(icon: Icons.add_home_outlined, label: 'List your property'.tr, onTap: () => context.go('/seller')),
          const SizedBox(height: 22),
          const SectionLabel('App'),
          _MenuRow(icon: Icons.language_rounded, label: 'Language'.tr, value: lang == 'hi' ? 'हिंदी' : 'English', onTap: () => showLanguageSheet(context)),
          _MenuRow(icon: Icons.school_outlined, label: 'Coaching / college'.tr, value: context.watch<PrefsState>().coaching?.name, onTap: () => context.push('/coaching')),
          _MenuRow(icon: Icons.support_agent_rounded, label: 'Help & support'.tr, onTap: () => context.push('/help')),
          _MenuRow(icon: Icons.description_outlined, label: 'Terms & privacy'.tr, onTap: () => context.push('/legal')),
          const SizedBox(height: 22),
          Row(children: [
            Expanded(child: SecondaryButton('Log out', height: 48, onPressed: () => showLogoutDialog(context))),
            const SizedBox(width: 10),
            Expanded(child: QuietButton('Delete account', color: AppColors.red, onPressed: () => showDeleteAccountSheet(context))),
          ]),
        ]),
      ),
    );
  }
}

class _MenuRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final String? value;
  final VoidCallback onTap;
  const _MenuRow({required this.icon, required this.label, this.value, required this.onTap});

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        child: Container(
          constraints: const BoxConstraints(minHeight: 56),
          decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: AppColors.hairline))),
          child: Row(children: [
            Container(width: 36, height: 36, decoration: BoxDecoration(color: AppColors.fill, borderRadius: BorderRadius.circular(10)), child: Icon(icon, size: 19)),
            const SizedBox(width: 14),
            Expanded(child: Text(label.tr, style: AppText.body(15, weight: FontWeight.w500))),
            if (value != null) Text(value!, style: AppText.body(13, color: AppColors.grey)),
            const SizedBox(width: 4),
            const Icon(Icons.chevron_right_rounded, color: AppColors.greyLight),
          ]),
        ),
      );
}

// ================================================================ 15 · Edit profile

class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});
  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  late final _name = TextEditingController(text: context.read<AuthState>().user?.name ?? '');
  late final _email = TextEditingController(text: context.read<AuthState>().user?.email ?? '');
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await context.read<AuthState>().updateProfile(name: _name.text.trim(), email: _email.text.trim());
      if (!mounted) return;
      showToast(context, 'Profile saved'.tr);
      context.pop();
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthState>().user;
    final coaching = context.watch<PrefsState>().coaching;
    if (user == null) return const SizedBox.shrink();
    return Scaffold(
      appBar: AppBar(leading: const BackArrow(), title: Text('Edit profile'.tr, style: AppText.body(16, weight: FontWeight.w600)), centerTitle: true),
      body: ListView(padding: const EdgeInsets.fromLTRB(20, 12, 20, 24), children: [
        Center(
          child: Container(
            decoration: const BoxDecoration(shape: BoxShape.circle, boxShadow: [BoxShadow(color: AppColors.tealTint, spreadRadius: 6)]),
            child: CircleAvatar(radius: 48, backgroundColor: AppColors.teal, child: Text(initials(_name.text, user.phone), style: AppText.display(32, color: Colors.white))),
          ),
        ),
        const SizedBox(height: 24),
        const FieldLabel('Full name'),
        TextField(controller: _name, textCapitalization: TextCapitalization.words, onChanged: (_) => setState(() {}), autofillHints: const [AutofillHints.name]),
        const SizedBox(height: 18),
        const FieldLabel('Email', optional: 'optional'),
        TextField(controller: _email, keyboardType: TextInputType.emailAddress, autofillHints: const [AutofillHints.email], decoration: const InputDecoration(hintText: 'you@example.com')),
        const SizedBox(height: 18),
        const FieldLabel('Mobile number'),
        Container(
          height: 52,
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(color: AppColors.ground, borderRadius: BorderRadius.circular(12)),
          child: Row(children: [
            Expanded(child: Text(prettyPhone(user.phone), style: AppText.body(15, weight: FontWeight.w500))),
            const Icon(Icons.check_rounded, size: 16, color: AppColors.tealDark),
            const SizedBox(width: 4),
            Text('Verified'.tr, style: AppText.body(12, weight: FontWeight.w700, color: AppColors.tealDark)),
          ]),
        ),
        const SizedBox(height: 6),
        Text('To change your number, contact support.'.tr, style: AppText.body(12, color: AppColors.grey)),
        const SizedBox(height: 18),
        Material(
          color: Colors.white,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: AppColors.line)),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () => context.push('/coaching'),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(children: [
                Container(width: 40, height: 40, decoration: BoxDecoration(color: AppColors.saffronTint, borderRadius: BorderRadius.circular(12)), child: const Icon(Icons.school_outlined, color: AppColors.saffronText, size: 20)),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('Your coaching / college'.tr, style: AppText.body(15, weight: FontWeight.w600)),
                    Text(coaching?.name ?? 'Not set'.tr, style: AppText.body(13, color: AppColors.grey)),
                  ]),
                ),
                const Icon(Icons.chevron_right_rounded, color: AppColors.greyLight),
              ]),
            ),
          ),
        ),
      ]),
      bottomNavigationBar: SafeArea(
        child: Padding(padding: const EdgeInsets.fromLTRB(20, 8, 20, 12), child: PrimaryButton('Save changes', busy: _busy, onPressed: _save)),
      ),
    );
  }
}

// ================================================================ 16 · Set coaching / college

class SetCoachingScreen extends StatefulWidget {
  const SetCoachingScreen({super.key});
  @override
  State<SetCoachingScreen> createState() => _SetCoachingScreenState();
}

class _SetCoachingScreenState extends State<SetCoachingScreen> {
  late final _name = TextEditingController(text: context.read<PrefsState>().coaching?.name ?? '');
  late LatLng? _point = context.read<PrefsState>().coaching == null ? null : LatLng(context.read<PrefsState>().coaching!.lat, context.read<PrefsState>().coaching!.lng);

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _useCurrent() async {
    final pos = await askLocation(context);
    if (pos != null) setState(() => _point = LatLng(pos.latitude, pos.longitude));
  }

  Future<void> _pick() async {
    final prefs = context.read<PrefsState>();
    final city = context.read<AppData>().city(prefs.city);
    final start = _point ?? (city != null ? LatLng(city.lat, city.lng) : const LatLng(25.2138, 75.8648));
    final res = await pickOnMap(context, initial: start, title: 'Move the map to your coaching or college'.tr);
    if (res != null) setState(() => _point = res);
  }

  Future<void> _save() async {
    final name = _name.text.trim().isEmpty ? 'your coaching'.tr : _name.text.trim();
    await context.read<PrefsState>().setCoaching(SavedPlace(name, _point!.latitude, _point!.longitude));
    if (!mounted) return;
    final prefs = context.read<PrefsState>();
    final f = SearchFilters()
      ..city = prefs.city
      ..lat = _point!.latitude
      ..lng = _point!.longitude
      ..nearLabel = name
      ..sort = 'distance';
    context.pushReplacement('/results', extra: f);
  }

  @override
  Widget build(BuildContext context) {
    final has = _point != null;
    return Scaffold(
      body: SafeArea(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Expanded(
            child: ListView(padding: const EdgeInsets.fromLTRB(8, 8, 20, 16), children: [
              const BackArrow(),
              Padding(
                padding: const EdgeInsets.only(left: 12),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const SizedBox(height: 8),
                  ScreenTitle('Where do you study or work?', size: 26, subtitle: 'We will show how far every room is from here.'.tr),
                  const SizedBox(height: 22),
                  const FieldLabel('Name'),
                  TextField(controller: _name, textCapitalization: TextCapitalization.words, decoration: InputDecoration(hintText: 'e.g. my coaching, Talwandi'.tr)),
                  const SizedBox(height: 18),
                  const FieldLabel('Location'),
                  OptionTile(
                    title: 'Use my current location'.tr,
                    subtitle: 'If you are there right now'.tr,
                    selected: false,
                    action: true,
                    leading: _sq(Icons.my_location_rounded, AppColors.teal),
                    onTap: _useCurrent,
                  ),
                  const SizedBox(height: 8),
                  OptionTile(
                    title: 'Pick on the map'.tr,
                    subtitle: 'Move a pin to the exact building'.tr,
                    selected: false,
                    action: true,
                    leading: _sq(Icons.place_outlined, AppColors.saffron, dark: true),
                    onTap: _pick,
                  ),
                  const SizedBox(height: 16),
                  if (has)
                    InfoBox('Location set (${_point!.latitude.toStringAsFixed(4)}, ${_point!.longitude.toStringAsFixed(4)}). You can change it any time.', icon: Icons.check_circle_outline_rounded)
                  else
                    Text('Choose one of the options above.'.tr, style: AppText.body(13, color: AppColors.grey)),
                  if (context.watch<PrefsState>().coaching != null) ...[
                    const SizedBox(height: 8),
                    QuietButton('Remove saved place', color: AppColors.red, onPressed: () {
                      context.read<PrefsState>().setCoaching(null);
                      context.pop();
                    }),
                  ],
                ]),
              ),
            ]),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
            decoration: const BoxDecoration(border: Border(top: BorderSide(color: AppColors.hairline))),
            child: PrimaryButton('Show rooms near here', onPressed: has ? _save : null),
          ),
        ]),
      ),
    );
  }

  Widget _sq(IconData icon, Color c, {bool dark = false}) => Container(
        width: 40,
        height: 40,
        decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(12)),
        child: Icon(icon, color: dark ? AppColors.midnight : Colors.white, size: 20),
      );
}

// ================================================================ 17 · Help

class HelpScreen extends StatefulWidget {
  const HelpScreen({super.key});
  @override
  State<HelpScreen> createState() => _HelpScreenState();
}

class _HelpScreenState extends State<HelpScreen> {
  int _open = 0;
  static const _faqs = [
    ('Do I pay any brokerage?', 'No brokerage on listings with the "No brokerage" badge. Broker listings show the brokerage amount up front.'),
    ("Why can't I see the owner's number?", 'To keep your number private and stop spam, our support team connects you with the owner.'),
    ('How do I book a visit?', 'Call or WhatsApp support from the property page. We fix a time with the owner and update it in My enquiries.'),
    ('How long does listing approval take?', 'Our team checks every new listing. You get a notification as soon as it is live.'),
  ];

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: ListView(padding: const EdgeInsets.fromLTRB(8, 8, 16, 24), children: [
            const BackArrow(),
            Padding(
              padding: const EdgeInsets.only(left: 8),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                const SizedBox(height: 8),
                const ScreenTitle('How can we help?'),
                const SizedBox(height: 18),
                Row(children: [
                  Expanded(child: _HelpTile(dark: true, icon: Icons.call_outlined, label: 'Call support'.tr, onTap: () => openSupport(context, whatsapp: false))),
                  const SizedBox(width: 10),
                  Expanded(child: _HelpTile(dark: false, icon: Icons.chat_bubble_outline_rounded, label: 'WhatsApp us'.tr, onTap: () => openSupport(context, whatsapp: true))),
                ]),
                const SizedBox(height: 22),
                const SectionLabel('Common questions'),
                for (var i = 0; i < _faqs.length; i++)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Container(
                      decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
                      clipBehavior: Clip.antiAlias,
                      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                        InkWell(
                          onTap: () => setState(() => _open = _open == i ? -1 : i),
                          child: Container(
                            constraints: const BoxConstraints(minHeight: 54),
                            padding: const EdgeInsets.symmetric(horizontal: 14),
                            child: Row(children: [
                              Expanded(child: Text(_faqs[i].$1.tr, style: AppText.body(14, weight: FontWeight.w600))),
                              AnimatedRotation(turns: _open == i ? 0.5 : 0, duration: const Duration(milliseconds: 180), child: const Icon(Icons.keyboard_arrow_down_rounded, color: AppColors.grey)),
                            ]),
                          ),
                        ),
                        AnimatedSize(
                          duration: const Duration(milliseconds: 180),
                          child: _open == i
                              ? Padding(padding: const EdgeInsets.fromLTRB(14, 0, 14, 14), child: Text(_faqs[i].$2.tr, style: AppText.body(13, color: AppColors.grey, height: 1.55)))
                              : const SizedBox(width: double.infinity),
                        ),
                      ]),
                    ),
                  ),
                const SizedBox(height: 10),
                Material(
                  color: AppColors.saffronTint,
                  borderRadius: BorderRadius.circular(16),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(16),
                    onTap: () {
                      final s = context.read<AppData>().support;
                      if (s == null) return;
                      launchUrl(Uri.parse('https://wa.me/${s.whatsapp}?text=${Uri.encodeComponent('I want to report a listing. Listing number: ')}'), mode: LaunchMode.externalApplication);
                    },
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Row(children: [
                        const Icon(Icons.flag_outlined, color: AppColors.saffronText),
                        const SizedBox(width: 12),
                        Expanded(child: Text('Report a fake or wrong listing'.tr, style: AppText.body(14, weight: FontWeight.w600, color: AppColors.saffronDeep))),
                        const Icon(Icons.chevron_right_rounded, color: AppColors.saffronText),
                      ]),
                    ),
                  ),
                ),
              ]),
            ),
          ]),
        ),
      );
}

class _HelpTile extends StatelessWidget {
  final bool dark;
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  const _HelpTile({required this.dark, required this.icon, required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) => Material(
        color: dark ? AppColors.midnight : AppColors.tealTint,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20), side: dark ? BorderSide.none : const BorderSide(color: AppColors.focusRing)),
        child: InkWell(
          borderRadius: BorderRadius.circular(20),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Icon(icon, color: dark ? Colors.white : AppColors.teal),
              const SizedBox(height: 12),
              Text(label.tr, style: AppText.body(15, weight: FontWeight.w600, color: dark ? Colors.white : AppColors.midnight)),
            ]),
          ),
        ),
      );
}

// ================================================================ 18 · Terms & privacy

class LegalScreen extends StatefulWidget {
  const LegalScreen({super.key});
  @override
  State<LegalScreen> createState() => _LegalScreenState();
}

class _LegalScreenState extends State<LegalScreen> {
  String _tab = 'privacy';

  // Placeholders: replace with your lawyer-approved text before launch.
  static const _docs = {
    'terms': [
      ('Who can use the app', '[YOUR TERMS: age, account rules]'),
      ('Listings', '[YOUR TERMS: what sellers must provide, approval, removal]'),
      ('Payments and deposits', '[YOUR TERMS: the app does not collect rent or deposits]'),
      ('Ending your account', '[YOUR TERMS: how accounts are closed]'),
    ],
    'privacy': [
      ('What we collect', '[YOUR POLICY: phone number, name, saved places, listings]'),
      ('Who sees your number', '[YOUR POLICY: only our support team, never owners or brokers]'),
      ('Location', '[YOUR POLICY: used on your phone to sort by distance]'),
      ('Delete your data', '[YOUR POLICY: Profile → Delete account removes everything]'),
    ],
  };

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: ListView(padding: const EdgeInsets.fromLTRB(8, 8, 20, 24), children: [
            const BackArrow(),
            Padding(
              padding: const EdgeInsets.only(left: 12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                const SizedBox(height: 8),
                const ScreenTitle('Terms & privacy'),
                const SizedBox(height: 14),
                SegmentedTabs<String>(options: const [('terms', 'Terms of use'), ('privacy', 'Privacy policy')], value: _tab, onChanged: (v) => setState(() => _tab = v)),
                const SizedBox(height: 18),
                Text('Last updated: [DATE]'.tr, style: AppText.body(12, color: AppColors.grey)),
                const SizedBox(height: 16),
                for (final (i, (title, body)) in _docs[_tab]!.indexed)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 16),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Container(
                        width: 26,
                        height: 26,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: AppColors.tealTint, borderRadius: BorderRadius.circular(8)),
                        child: Text('${i + 1}', style: AppText.display(13, color: AppColors.tealDark)),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(title.tr, style: AppText.body(15, weight: FontWeight.w600)),
                          const SizedBox(height: 4),
                          Text(body.tr, style: AppText.body(13, color: AppColors.grey, height: 1.55)),
                        ]),
                      ),
                    ]),
                  ),
              ]),
            ),
          ]),
        ),
      );
}
