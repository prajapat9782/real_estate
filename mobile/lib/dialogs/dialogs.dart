import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../state/data.dart';
import '../state/prefs.dart';
import '../theme.dart';
import '../utils/format.dart';
import '../widgets/ui.dart';
import '../i18n/i18n.dart';

// ================================================================ contact support

/// Bottom sheet: "Talk to our team" with Call / WhatsApp tiles. Logs an enquiry, then opens the dialer or WhatsApp.
Future<void> showContactSheet(BuildContext context, Property p) async {
  if (!context.read<AuthState>().loggedIn) {
    context.push('/welcome');
    return;
  }
  await showAppSheet<void>(context, builder: (_) => _ContactSheet(p: p));
}

class _ContactSheet extends StatefulWidget {
  final Property p;
  const _ContactSheet({required this.p});

  @override
  State<_ContactSheet> createState() => _ContactSheetState();
}

class _ContactSheetState extends State<_ContactSheet> {
  String? _busy;

  Future<void> _go(String channel) async {
    setState(() => _busy = channel);
    final messenger = ScaffoldMessenger.of(context);
    final nav = Navigator.of(context);
    try {
      final res = await context.read<ApiClient>().post<Map<String, dynamic>>('/enquiries', {'propertyId': widget.p.id, 'channel': channel});
      final uri = channel == 'whatsapp' ? Uri.parse(res['whatsappUrl'] as String) : Uri(scheme: 'tel', path: res['supportPhone'] as String);
      nav.pop();
      if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        messenger.showSnackBar(SnackBar(content: Text((channel == 'call' ? 'Could not open the dialer' : 'Could not open WhatsApp').tr)));
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _busy = null);
      messenger.showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.p;
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          const IconBadge(Icons.headset_mic_outlined, size: 64),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Talk to our team'.tr, style: AppText.display(22)),
              const SizedBox(height: 3),
              Text('We know this property and the owner.'.tr, style: AppText.body(13, color: AppColors.grey)),
            ]),
          ),
        ]),
        const SizedBox(height: 18),
        Container(
          padding: const EdgeInsets.fromLTRB(12, 10, 10, 10),
          decoration: BoxDecoration(color: AppColors.ground, borderRadius: BorderRadius.circular(14)),
          child: Row(children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(p.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(14, weight: FontWeight.w600)),
                Text('${p.locality} · ${formatPrice(p.price)}${shortSuffix(p.priceUnit)}', style: AppText.body(12, color: AppColors.grey)),
              ]),
            ),
            Pill.saffron('#${p.listingNo}'),
          ]),
        ),
        const SizedBox(height: 14),
        Row(children: [
          Expanded(
            child: _ContactTile(
              dark: true,
              icon: Icons.call_outlined,
              title: 'Call now'.tr,
              sub: 'Talk in Hindi or English',
              busy: _busy == 'call',
              onTap: _busy == null ? () => _go('call') : null,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: _ContactTile(
              dark: false,
              icon: Icons.chat_bubble_outline_rounded,
              title: 'WhatsApp'.tr,
              sub: 'Message with listing no.',
              busy: _busy == 'whatsapp',
              onTap: _busy == null ? () => _go('whatsapp') : null,
            ),
          ),
        ]),
        const SizedBox(height: 14),
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Icon(Icons.lock_outline_rounded, size: 16, color: AppColors.teal),
          const SizedBox(width: 8),
          Expanded(child: Text('Your number is not shared with the owner. Never pay before you visit.'.tr, style: AppText.body(12, color: AppColors.grey, height: 1.45))),
        ]),
      ]),
    );
  }
}

class _ContactTile extends StatelessWidget {
  final bool dark;
  final IconData icon;
  final String title;
  final String sub;
  final bool busy;
  final VoidCallback? onTap;
  const _ContactTile({required this.dark, required this.icon, required this.title, required this.sub, required this.busy, this.onTap});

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
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(color: dark ? const Color(0x1FFFFFFF) : AppColors.teal, borderRadius: BorderRadius.circular(12)),
                child: busy
                    ? const Padding(padding: EdgeInsets.all(10), child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                    : Icon(icon, color: Colors.white, size: 20),
              ),
              const SizedBox(height: 14),
              Text(title.tr, style: AppText.body(16, weight: FontWeight.w600, color: dark ? Colors.white : AppColors.midnight)),
              const SizedBox(height: 2),
              Text(sub.tr, style: AppText.body(12, color: dark ? const Color(0xFFD1D5DB) : AppColors.tealDark)),
            ]),
          ),
        ),
      );
}

/// Opens the support phone or WhatsApp directly (Help screen), without a listing.
Future<void> openSupport(BuildContext context, {required bool whatsapp}) async {
  final s = context.read<AppData>().support;
  if (s == null) return showToast(context, 'Support contact not loaded. Check your internet.'.tr);
  final uri = whatsapp ? Uri.parse('https://wa.me/${s.whatsapp}') : Uri(scheme: 'tel', path: s.phone);
  if (!await launchUrl(uri, mode: LaunchMode.externalApplication) && context.mounted) {
    showToast(context, 'Could not open ${whatsapp ? 'WhatsApp' : 'the dialer'}');
  }
}

// ================================================================ city

Future<void> showCitySheet(BuildContext context) => showAppSheet<void>(context, builder: (_) => const _CitySheet());

class _CitySheet extends StatefulWidget {
  const _CitySheet();
  @override
  State<_CitySheet> createState() => _CitySheetState();
}

class _CitySheetState extends State<_CitySheet> {
  late String _sel = context.read<PrefsState>().city;

  @override
  Widget build(BuildContext context) {
    final cities = context.watch<AppData>().cities;
    final selName = cities.where((c) => c.slug == _sel).map((c) => c.name).firstOrNull ?? cityName(_sel);
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('Where are you moving?'.tr, style: AppText.display(22)),
        const SizedBox(height: 4),
        Text('We show rooms in these cities for now.'.tr, style: AppText.body(13, color: AppColors.grey)),
        const SizedBox(height: 16),
        Material(
          color: AppColors.tealTint,
          borderRadius: BorderRadius.circular(16),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () async {
              final nav = Navigator.of(context);
              final pos = await askLocation(context);
              if (pos == null) return;
              nav.pop();
              if (context.mounted) context.push('/results', extra: SearchFilters()..lat = pos.latitude..lng = pos.longitude..nearLabel = 'you'..sort = 'distance');
            },
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Row(children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(color: AppColors.teal, borderRadius: BorderRadius.circular(12)),
                  child: const Icon(Icons.my_location_rounded, color: Colors.white, size: 20),
                ),
                const SizedBox(width: 12),
                Expanded(child: Text('Use my current location'.tr, style: AppText.body(15, weight: FontWeight.w600))),
                const Icon(Icons.chevron_right_rounded, color: AppColors.tealDark),
              ]),
            ),
          ),
        ),
        const SizedBox(height: 12),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          childAspectRatio: 2.5,
          children: [
            for (final c in cities)
              OptionTile(title: c.name, subtitle: c.nameHi, selected: _sel == c.slug, minHeight: 0, onTap: () => setState(() => _sel = c.slug)),
          ],
        ),
        const SizedBox(height: 16),
        PrimaryButton('Show rooms in $selName', onPressed: () {
          context.read<PrefsState>().setCity(_sel);
          Navigator.of(context).pop();
        }),
      ]),
    );
  }
}

// ================================================================ location permission

/// Explains why, then asks the OS for location. Returns null if refused.
Future<Position?> askLocation(BuildContext context) async {
  final prefs = context.read<PrefsState>();
  var perm = await Geolocator.checkPermission();
  if (perm == LocationPermission.denied && context.mounted) {
    final ok = await showAppDialog<bool>(context, builder: (_) => const _LocationDialog());
    await prefs.setLocationAsked();
    if (ok != true) return null;
    perm = await Geolocator.requestPermission();
  }
  if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
    if (context.mounted) showToast(context, 'Location is off. You can turn it on in phone settings.'.tr);
    return null;
  }
  try {
    return await Geolocator.getCurrentPosition();
  } catch (_) {
    if (context.mounted) showToast(context, 'Could not get your location'.tr);
    return null;
  }
}

class _LocationDialog extends StatelessWidget {
  const _LocationDialog();

  @override
  Widget build(BuildContext context) => Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        SizedBox(
          height: 160,
          child: Stack(children: [
            Positioned.fill(child: Container(color: AppColors.tealTint)),
            Positioned(left: -20, right: -20, top: 64, child: Transform.rotate(angle: -0.17, child: Container(height: 12, color: Colors.white))),
            Positioned(left: 200, top: -20, bottom: -20, child: Transform.rotate(angle: -0.17, child: Container(width: 10, color: Colors.white))),
            Positioned(left: 30, top: 96, child: Container(width: 70, height: 40, decoration: BoxDecoration(color: AppColors.focusRing, borderRadius: BorderRadius.circular(10)))),
            Positioned(right: 30, top: 20, child: Container(width: 80, height: 40, decoration: BoxDecoration(color: AppColors.focusRing, borderRadius: BorderRadius.circular(10)))),
            Center(child: Container(width: 120, height: 120, decoration: BoxDecoration(color: AppColors.teal.withValues(alpha: 0.12), shape: BoxShape.circle))),
            Center(child: Container(width: 64, height: 64, decoration: BoxDecoration(color: AppColors.teal.withValues(alpha: 0.2), shape: BoxShape.circle))),
            Center(
              child: Container(
                width: 22,
                height: 22,
                decoration: BoxDecoration(color: AppColors.teal, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 4)),
              ),
            ),
            const Positioned(left: 62, top: 30, child: Pill('₹8.5k', bg: Colors.white, fg: AppColors.midnight, size: 11)),
            const Positioned(right: 40, bottom: 26, child: Pill('₹6k', bg: AppColors.midnight, fg: Colors.white, size: 11)),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.all(24),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text('See places around you'.tr, textAlign: TextAlign.center, style: AppText.display(24)),
            const SizedBox(height: 8),
            Text('Allow location to sort rooms by distance and show how far each one is from you.'.tr,
                textAlign: TextAlign.center, style: AppText.body(14, color: AppColors.grey, height: 1.5)),
            const SizedBox(height: 18),
            PrimaryButton('Allow while using the app', onPressed: () => Navigator.of(context).pop(true)),
            const SizedBox(height: 4),
            QuietButton('Not now', color: AppColors.midnight, onPressed: () => Navigator.of(context).pop(false)),
            const SizedBox(height: 4),
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              const Icon(Icons.lock_outline_rounded, size: 14, color: AppColors.teal),
              const SizedBox(width: 6),
              Text('Your location is never shown to anyone'.tr, style: AppText.body(12, color: AppColors.grey)),
            ]),
          ]),
        ),
      ]);
}

// ================================================================ language

Future<void> showLanguageSheet(BuildContext context) => showAppSheet<void>(context, builder: (_) => const _LanguageSheet());

class _LanguageSheet extends StatefulWidget {
  const _LanguageSheet();
  @override
  State<_LanguageSheet> createState() => _LanguageSheetState();
}

class _LanguageSheetState extends State<_LanguageSheet> {
  late String _sel = context.read<PrefsState>().language;

  Widget _badge(String text, bool on) => Container(
        width: 40,
        height: 40,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: on ? AppColors.teal : AppColors.fill, borderRadius: BorderRadius.circular(12)),
        child: Text(text, style: AppText.body(14, weight: FontWeight.w700, color: on ? Colors.white : AppColors.midnight)),
      );

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Container(
              width: 64,
              height: 64,
              decoration: const BoxDecoration(color: AppColors.tealTint, shape: BoxShape.circle, boxShadow: [BoxShadow(color: AppColors.tealSoft, spreadRadius: 8)]),
              alignment: Alignment.center,
              child: Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: const BoxDecoration(color: AppColors.teal, shape: BoxShape.circle),
                child: Text('अ', style: AppText.body(16, weight: FontWeight.w700, color: Colors.white)),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('App language'.tr, style: AppText.display(22)),
                Text('भाषा चुनें · Choose language'.tr, style: AppText.body(13, color: AppColors.grey)),
              ]),
            ),
          ]),
          const SizedBox(height: 18),
          OptionTile(title: 'English'.tr, subtitle: 'Default'.tr, leading: _badge('EN', _sel == 'en'), selected: _sel == 'en', onTap: () => setState(() => _sel = 'en')),
          const SizedBox(height: 8),
          OptionTile(title: 'हिंदी', subtitle: 'Hindi'.tr, leading: _badge('हि', _sel == 'hi'), selected: _sel == 'hi', onTap: () => setState(() => _sel = 'hi')),
          const SizedBox(height: 18),
          PrimaryButton('Save', onPressed: () {
            context.read<PrefsState>().setLanguage(_sel);
            Navigator.of(context).pop();
          }),
        ]),
      );
}

// ================================================================ log out

Future<void> showLogoutDialog(BuildContext context) async {
  final ok = await showAppDialog<bool>(
    context,
    builder: (ctx) => Padding(
      padding: const EdgeInsets.fromLTRB(22, 28, 22, 20),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        const IconBadge.saffron(Icons.logout_rounded),
        const SizedBox(height: 18),
        Text('Log out?'.tr, style: AppText.display(22)),
        const SizedBox(height: 6),
        Text('Your saved places and listings stay safe. Log in again with your phone number any time.'.tr,
            textAlign: TextAlign.center, style: AppText.body(14, color: AppColors.grey, height: 1.5)),
        const SizedBox(height: 18),
        Row(children: [
          Expanded(child: SecondaryButton('Stay', height: 50, onPressed: () => Navigator.of(ctx).pop(false))),
          const SizedBox(width: 10),
          Expanded(child: PrimaryButton('Log out', height: 50, onPressed: () => Navigator.of(ctx).pop(true))),
        ]),
      ]),
    ),
  );
  if (ok == true && context.mounted) {
    await context.read<AuthState>().logout();
    if (context.mounted) context.go('/');
  }
}

// ================================================================ delete account

Future<void> showDeleteAccountSheet(BuildContext context) => showAppSheet<void>(context, builder: (_) => const _DeleteSheet());

class _DeleteSheet extends StatefulWidget {
  const _DeleteSheet();
  @override
  State<_DeleteSheet> createState() => _DeleteSheetState();
}

class _DeleteSheetState extends State<_DeleteSheet> {
  final _c = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  Future<void> _delete() async {
    setState(() => _busy = true);
    final router = GoRouter.of(context);
    final nav = Navigator.of(context);
    try {
      await context.read<AuthState>().deleteAccount();
      nav.pop();
      router.go('/welcome');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      showToast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final ok = _c.text.trim().toUpperCase() == 'DELETE';
    Widget bullet(String t) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 5),
          child: Row(children: [
            Container(width: 6, height: 6, decoration: const BoxDecoration(color: AppColors.red, shape: BoxShape.circle)),
            const SizedBox(width: 10),
            Expanded(child: Text(t.tr, style: AppText.body(14))),
          ]),
        );
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const Center(child: IconBadge.red(Icons.delete_outline_rounded)),
        const SizedBox(height: 14),
        Text('Delete your account?'.tr, textAlign: TextAlign.center, style: AppText.display(22)),
        const SizedBox(height: 4),
        Text("This can't be undone. You will lose:", textAlign: TextAlign.center, style: AppText.body(14, color: AppColors.grey)),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          decoration: BoxDecoration(color: AppColors.ground, borderRadius: BorderRadius.circular(16)),
          child: Column(children: [
            bullet('Your saved properties'),
            bullet('Your listings, with their views and enquiries'),
            bullet('Your profile and enquiry history'),
          ]),
        ),
        const SizedBox(height: 14),
        const FieldLabel('Type DELETE to confirm'),
        TextField(
          controller: _c,
          autocorrect: false,
          textCapitalization: TextCapitalization.characters,
          decoration: InputDecoration(hintText: 'DELETE'.tr),
          onChanged: (_) => setState(() {}),
        ),
        const SizedBox(height: 16),
        Row(children: [
          Expanded(child: PrimaryButton('Keep account', onPressed: () => Navigator.of(context).pop())),
          const SizedBox(width: 10),
          Expanded(
            child: ok
                ? PrimaryButton('Delete', color: AppColors.red, busy: _busy, onPressed: _delete)
                : const SecondaryButton('Delete', color: AppColors.greyLight),
          ),
        ]),
      ]),
    );
  }
}

// ================================================================ mark rented / sold

/// Returns true if the listing was marked rented / sold.
Future<bool> showMarkRentedSheet(BuildContext context, Property p) async {
  final res = await showAppSheet<bool>(context, builder: (_) => _MarkRentedSheet(p: p));
  return res == true;
}

class _MarkRentedSheet extends StatefulWidget {
  final Property p;
  const _MarkRentedSheet({required this.p});
  @override
  State<_MarkRentedSheet> createState() => _MarkRentedSheetState();
}

class _MarkRentedSheetState extends State<_MarkRentedSheet> {
  String _where = 'app';
  bool _busy = false;

  bool get _rent => widget.p.listingType == 'rent';

  Future<void> _confirm() async {
    setState(() => _busy = true);
    final nav = Navigator.of(context);
    try {
      await context.read<ApiClient>().patch<void>('/properties/${widget.p.id}/status', {'status': _rent ? 'rented' : 'sold'});
      nav.pop(true);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      showToast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Center(child: IconBadge.saffron(Icons.key_rounded)),
          const SizedBox(height: 14),
          Text((_rent ? 'Got a tenant? Congrats!' : 'Sold? Congrats!').tr, textAlign: TextAlign.center, style: AppText.display(22)),
          const SizedBox(height: 6),
          Text('{title} will be hidden from search. You can make it live again any time.'.trf({'title': widget.p.title}),
              textAlign: TextAlign.center, style: AppText.body(14, color: AppColors.grey, height: 1.5)),
          const SizedBox(height: 18),
          Text((_rent ? 'Where did you find them?' : 'Who bought it?').tr, style: AppText.body(13, weight: FontWeight.w600, color: AppColors.label)),
          const SizedBox(height: 8),
          OptionTile(title: 'Through RoomSetu'.tr, selected: _where == 'app', minHeight: 54, onTap: () => setState(() => _where = 'app')),
          const SizedBox(height: 8),
          OptionTile(title: 'Somewhere else'.tr, selected: _where == 'other', minHeight: 54, onTap: () => setState(() => _where = 'other')),
          const SizedBox(height: 18),
          Row(children: [
            Expanded(child: SecondaryButton('Not yet', onPressed: () => Navigator.of(context).pop(false))),
            const SizedBox(width: 10),
            Expanded(child: PrimaryButton(_rent ? 'Mark rented' : 'Mark sold', busy: _busy, onPressed: _confirm)),
          ]),
        ]),
      );
}

// ================================================================ listing submitted

Future<void> showSubmittedDialog(BuildContext context, {required bool isEdit}) async {
  final next = await showAppDialog<String>(
    context,
    dismissible: false,
    builder: (ctx) => Padding(
      padding: const EdgeInsets.fromLTRB(24, 32, 24, 24),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        SizedBox(
          width: 120,
          height: 120,
          child: Stack(alignment: Alignment.center, children: [
            Container(decoration: const BoxDecoration(color: AppColors.tealSoft, shape: BoxShape.circle)),
            const Positioned(top: 6, right: 14, child: _Dot(10, AppColors.saffron)),
            const Positioned(bottom: 14, left: 8, child: _Dot(7, AppColors.teal)),
            const Positioned(top: 26, left: 4, child: _Dot(5, AppColors.saffron)),
            Container(
              width: 88,
              height: 88,
              decoration: const BoxDecoration(color: AppColors.tealTint, shape: BoxShape.circle),
              alignment: Alignment.center,
              child: Container(
                width: 60,
                height: 60,
                decoration: BoxDecoration(
                  color: AppColors.teal,
                  shape: BoxShape.circle,
                  boxShadow: [BoxShadow(color: AppColors.teal.withValues(alpha: 0.35), blurRadius: 20, offset: const Offset(0, 8))],
                ),
                child: const Icon(Icons.check_rounded, color: Colors.white, size: 32),
              ),
            ),
          ]),
        ),
        const SizedBox(height: 18),
        Text('Sent for review'.tr, style: AppText.display(26)),
        const SizedBox(height: 8),
        Text(
          isEdit ? 'Our team will check your changes. We will notify you when it is live again.' : 'Our team will check your listing. We will notify you as soon as it is live.',
          textAlign: TextAlign.center,
          style: AppText.body(14, color: AppColors.grey, height: 1.5),
        ),
        const SizedBox(height: 18),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: AppColors.ground, borderRadius: BorderRadius.circular(16)),
          child: Column(children: [
            _TimelineRow(label: 'Submitted'.tr, state: 2),
            const SizedBox(height: 12),
            _TimelineRow(label: 'Team review'.tr, state: 1),
            const SizedBox(height: 12),
            _TimelineRow(label: 'Live for buyers'.tr, state: 0),
          ]),
        ),
        const SizedBox(height: 18),
        SizedBox(width: double.infinity, child: PrimaryButton('Go to my listings', onPressed: () => Navigator.of(ctx).pop('listings'))),
        const SizedBox(height: 4),
        QuietButton('Add another property', onPressed: () => Navigator.of(ctx).pop('new')),
      ]),
    ),
  );
  if (!context.mounted) return;
  if (next == 'new') {
    context.pushReplacement('/seller/new');
  } else {
    context.go('/seller');
  }
}

class _Dot extends StatelessWidget {
  final double size;
  final Color color;
  const _Dot(this.size, this.color);
  @override
  Widget build(BuildContext context) => Container(width: size, height: size, decoration: BoxDecoration(color: color, shape: BoxShape.circle));
}

class _TimelineRow extends StatelessWidget {
  final String label;
  final int state; // 2 done, 1 now, 0 later
  const _TimelineRow({required this.label, required this.state});

  @override
  Widget build(BuildContext context) => Row(children: [
        Container(
          width: 22,
          height: 22,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: state == 2 ? AppColors.teal : Colors.white,
            border: state == 2 ? null : Border.all(color: state == 1 ? AppColors.saffron : AppColors.border, width: state == 1 ? 6 : 2),
          ),
          child: state == 2 ? const Icon(Icons.check_rounded, color: Colors.white, size: 13) : null,
        ),
        const SizedBox(width: 10),
        Expanded(child: Text(label.tr, style: AppText.body(14, weight: state == 0 ? FontWeight.w500 : FontWeight.w600, color: state == 0 ? AppColors.greyMid : AppColors.midnight))),
        if (state == 1) const Pill.saffronTint('Now'),
      ]);
}
