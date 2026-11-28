import 'dart:async';

import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../config.dart';
import '../state/auth_state.dart';
import '../state/data.dart';
import '../state/prefs.dart';
import '../theme.dart';
import '../utils/format.dart';
import '../widgets/ui.dart';
import '../i18n/i18n.dart';

class _Logo extends StatelessWidget {
  const _Logo();
  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(color: AppColors.teal, borderRadius: BorderRadius.circular(10)),
          child: const Icon(Icons.home_outlined, color: Colors.white, size: 22),
        ),
        const SizedBox(width: 10),
        Text(AppConfig.appName, style: AppText.display(20)),
      ]);
}

Widget _terms() => Text.rich(
      TextSpan(children: [
        TextSpan(text: 'By continuing you agree to our '.tr, style: AppText.body(12, color: AppColors.grey)),
        TextSpan(text: 'Terms'.tr, style: AppText.body(12, weight: FontWeight.w600, color: AppColors.tealDark)),
        TextSpan(text: ' and '.tr, style: AppText.body(12, color: AppColors.grey)),
        TextSpan(text: 'Privacy Policy'.tr, style: AppText.body(12, weight: FontWeight.w600, color: AppColors.tealDark)),
      ]),
      textAlign: TextAlign.center,
    );

// ================================================================ 1 · Welcome

class WelcomeScreen extends StatelessWidget {
  final String next;
  const WelcomeScreen({super.key, this.next = '/'});

  @override
  Widget build(BuildContext context) {
    final prefs = context.watch<PrefsState>();
    return Scaffold(
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, c) => SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 24),
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: c.maxHeight - 40),
              child: IntrinsicHeight(
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Row(children: [
                    const _Logo(),
                    const Spacer(),
                    SegmentedTabs<String>(
                      options: const [('en', 'EN'), ('hi', 'हिंदी')],
                      value: prefs.language,
                      height: 38,
                      onChanged: (v) => context.read<PrefsState>().setLanguage(v),
                    ).wrapWidth(120),
                  ]),
                  const SizedBox(height: 36),
                  const _HeroCards(),
                  const Spacer(),
                  const SizedBox(height: 24),
                  Text.rich(
                    TextSpan(children: [
                      TextSpan(text: 'New city?\n'.tr, style: AppText.display(34, height: 1.12)),
                      TextSpan(text: 'Find your room in a day.'.tr, style: AppText.display(34, height: 1.12, color: AppColors.teal)),
                    ]),
                  ),
                  const SizedBox(height: 12),
                  Text('PGs, hostels, rooms and flats in Kota, Jaipur, Sikar, Ajmer and Delhi. Every listing is checked by our team.'.tr,
                      style: AppText.body(16, color: AppColors.grey, height: 1.5)),
                  const SizedBox(height: 28),
                  PrimaryButton('Continue with mobile number', icon: Icons.smartphone_rounded, height: 54, onPressed: () {
                    context.read<PrefsState>().setOnboarded();
                    context.push('/login?next=${Uri.encodeComponent(next)}');
                  }),
                  const SizedBox(height: 10),
                  SecondaryButton('Browse without login', height: 48, onPressed: () {
                    context.read<PrefsState>().setOnboarded();
                    context.go('/');
                  }),
                  const SizedBox(height: 14),
                  _terms(),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

extension on Widget {
  Widget wrapWidth(double w) => SizedBox(width: w, child: this);
}

class _HeroCards extends StatelessWidget {
  const _HeroCards();

  @override
  Widget build(BuildContext context) {
    BoxDecoration card() => BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.line),
          boxShadow: const [BoxShadow(color: Color(0x0F111827), blurRadius: 24, offset: Offset(0, 8))],
        );
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Align(
        alignment: Alignment.centerLeft,
        child: Transform.rotate(
          angle: -0.035,
          child: Container(
            width: 268,
            padding: const EdgeInsets.all(14),
            decoration: card(),
            child: Row(children: [
              Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(color: AppColors.tealTint, borderRadius: BorderRadius.circular(12)),
                child: const Icon(Icons.apartment_rounded, color: AppColors.teal, size: 28),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Boys PG · 2 sharing'.tr, style: AppText.body(14, weight: FontWeight.w600)),
                  Text('Talwandi, Kota'.tr, style: AppText.body(12, color: AppColors.grey)),
                  const SizedBox(height: 2),
                  Text.rich(TextSpan(children: [
                    TextSpan(text: '₹8,500', style: AppText.body(14, weight: FontWeight.w700)),
                    TextSpan(text: '/bed/month'.tr, style: AppText.body(12, color: AppColors.grey)),
                  ])),
                ]),
              ),
            ]),
          ),
        ),
      ),
      const SizedBox(height: 12),
      Align(
        alignment: Alignment.centerRight,
        child: Transform.rotate(
          angle: 0.026,
          child: Container(
            width: 250,
            padding: const EdgeInsets.all(14),
            decoration: card(),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Row(children: [Pill.green('No brokerage', size: 11), SizedBox(width: 6), Pill.teal('Verified', size: 11)]),
              const SizedBox(height: 8),
              Text('1 BHK near Malviya Nagar'.tr, style: AppText.body(14, weight: FontWeight.w600)),
              Text('Jaipur · Available now'.tr, style: AppText.body(12, color: AppColors.grey)),
            ]),
          ),
        ),
      ),
      const SizedBox(height: 12),
      const Align(alignment: Alignment.centerLeft, child: Padding(padding: EdgeInsets.only(left: 24), child: Pill.saffron('1.2 km from your coaching', icon: Icons.place_outlined, size: 13))),
    ]);
  }
}

// ================================================================ 2 · Mobile number

class PhoneScreen extends StatefulWidget {
  final String next;
  const PhoneScreen({super.key, this.next = '/'});
  @override
  State<PhoneScreen> createState() => _PhoneScreenState();
}

class _PhoneScreenState extends State<PhoneScreen> {
  final _phone = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  String get _digits => _phone.text.replaceAll(RegExp(r'\D'), '');

  Future<void> _send() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await context.read<AuthState>().requestOtp(_digits);
      if (!mounted) return;
      context.push('/otp?phone=$_digits&next=${Uri.encodeComponent(widget.next)}&wait=${res.resendAfter}&dev=${res.devBypass ? 1 : 0}');
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 8, 24, 24),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              const BackArrow(),
              Expanded(
                child: ListView(padding: const EdgeInsets.only(left: 10, top: 20), children: [
                  ScreenTitle('Enter your mobile number', size: 30, subtitle: 'We will send a 6-digit OTP. No password needed. New here? This creates your account.'.tr),
                  const SizedBox(height: 32),
                  const FieldLabel('Mobile number'),
                  TextField(
                    controller: _phone,
                    autofocus: true,
                    keyboardType: TextInputType.phone,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(10)],
                    style: AppText.body(18, weight: FontWeight.w600).copyWith(letterSpacing: 1),
                    autofillHints: const [AutofillHints.telephoneNumberNational],
                    decoration: InputDecoration(
                      hintText: '98765 43210',
                      prefixIcon: Container(
                        margin: const EdgeInsets.only(right: 10),
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        decoration: const BoxDecoration(color: AppColors.ground, border: Border(right: BorderSide(color: AppColors.line)), borderRadius: BorderRadius.horizontal(left: Radius.circular(12))),
                        child: Row(mainAxisSize: MainAxisSize.min, children: [
                          const _Flag(),
                          const SizedBox(width: 6),
                          Text('+91', style: AppText.body(16, weight: FontWeight.w600)),
                        ]),
                      ),
                    ),
                    onChanged: (_) => setState(() {}),
                    onSubmitted: (_) => _digits.length == 10 ? _send() : null,
                  ),
                  const SizedBox(height: 8),
                  Text(_error ?? '10-digit number. We will never share it.'.tr, style: AppText.body(13, color: _error != null ? AppColors.red : AppColors.grey)),
                  const SizedBox(height: 24),
                  const InfoBox('Your number is never shown to owners or brokers. Our support team helps you with every property.'),
                ]),
              ),
              Padding(
                padding: const EdgeInsets.only(left: 10),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  PrimaryButton('Send OTP', height: 54, busy: _busy, onPressed: _digits.length == 10 ? _send : null),
                  const SizedBox(height: 14),
                  _terms(),
                ]),
              ),
            ]),
          ),
        ),
      );
}

class _Flag extends StatelessWidget {
  const _Flag();
  @override
  Widget build(BuildContext context) => Container(
        width: 20,
        height: 14,
        decoration: BoxDecoration(border: Border.all(color: AppColors.line), borderRadius: BorderRadius.circular(2)),
        child: const Column(children: [
          Expanded(child: ColoredBox(color: Color(0xFFFF9933))),
          Expanded(child: ColoredBox(color: Colors.white)),
          Expanded(child: ColoredBox(color: Color(0xFF138808))),
        ]),
      );
}

// ================================================================ 3 · OTP

class OtpScreen extends StatefulWidget {
  final String phone;
  final String next;
  final int wait;
  final bool devBypass;
  const OtpScreen({super.key, required this.phone, this.next = '/', this.wait = 60, this.devBypass = false});
  @override
  State<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends State<OtpScreen> {
  final _code = TextEditingController();
  final _focus = FocusNode();
  bool _busy = false;
  String? _error;
  late int _left = widget.wait;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _tick();
  }

  void _tick() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_left <= 1) t.cancel();
      if (mounted) setState(() => _left = (_left - 1).clamp(0, 999));
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _code.dispose();
    _focus.dispose();
    super.dispose();
  }

  String get _pretty => '+91 ${widget.phone.substring(0, 5)} ${widget.phone.substring(5)}';

  Future<void> _verify() async {
    if (_code.text.length != 6 || _busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final auth = context.read<AuthState>();
      await auth.verifyOtp(widget.phone, _code.text);
      if (!mounted) return;
      context.read<AppData>().refreshUnread();
      final isNew = auth.user?.name == null && !context.read<PrefsState>().signupDone;
      context.go(isNew ? '/signup?next=${Uri.encodeComponent(widget.next)}' : (widget.next.startsWith('/') ? widget.next : '/'));
    } on ApiException catch (e) {
      setState(() {
        _error = e.message;
        _code.clear();
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _resend() async {
    try {
      final res = await context.read<AuthState>().requestOtp(widget.phone);
      setState(() => _left = res.resendAfter);
      _tick();
      if (mounted) showToast(context, 'New OTP sent'.tr);
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final code = _code.text;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 8, 24, 24),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            const BackArrow(),
            Expanded(
              child: ListView(padding: const EdgeInsets.only(left: 10, top: 20), children: [
                Text('Verify your number'.tr, style: AppText.display(30, height: 1.15)),
                const SizedBox(height: 10),
                Wrap(crossAxisAlignment: WrapCrossAlignment.center, children: [
                  Text('Enter the 6-digit code sent to '.tr, style: AppText.body(15, color: AppColors.grey, height: 1.5)),
                  Text(_pretty, style: AppText.body(15, weight: FontWeight.w600)),
                  QuietButton('Change', onPressed: () => context.pop()),
                ]),
                const SizedBox(height: 24),
                // One hidden field drives six boxes, so SMS autofill and paste work.
                GestureDetector(
                  onTap: () => _focus.requestFocus(),
                  child: Stack(children: [
                    Opacity(
                      opacity: 0,
                      child: TextField(
                        controller: _code,
                        focusNode: _focus,
                        autofocus: true,
                        keyboardType: TextInputType.number,
                        autofillHints: const [AutofillHints.oneTimeCode],
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
                        onChanged: (v) {
                          setState(() {});
                          if (v.length == 6) _verify();
                        },
                      ),
                    ),
                    Row(children: [
                      for (var i = 0; i < 6; i++) ...[
                        if (i > 0) const SizedBox(width: 8),
                        Expanded(
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 120),
                            height: 58,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: i < code.length ? AppColors.ground : Colors.white,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: _error != null ? AppColors.red : (i == code.length ? AppColors.teal : AppColors.border),
                                width: i == code.length ? 2 : 1,
                              ),
                              boxShadow: i == code.length ? const [BoxShadow(color: AppColors.focusRing, spreadRadius: 4)] : null,
                            ),
                            child: Text(i < code.length ? code[i] : '', style: AppText.body(24, weight: FontWeight.w700)),
                          ),
                        ),
                      ],
                    ]),
                  ]),
                ),
                if (_error != null) ...[const SizedBox(height: 10), Text(_error!, style: AppText.body(13, color: AppColors.red))],
                const SizedBox(height: 16),
                Row(children: [
                  Text("Didn't get it?", style: AppText.body(14, color: AppColors.grey)),
                  const Spacer(),
                  if (_left > 0)
                    Row(children: [
                      const Icon(Icons.schedule_rounded, size: 16, color: AppColors.grey),
                      const SizedBox(width: 6),
                      Text('Resend in {time}'.trf({'time': '0:${_left.toString().padLeft(2, '0')}'}), style: AppText.body(14, weight: FontWeight.w500, color: AppColors.grey)),
                    ])
                  else
                    QuietButton('Resend OTP', onPressed: _resend),
                ]),
                const SizedBox(height: 20),
                if (widget.devBypass)
                  const InfoBox('Local mode: no SMS is sent. Use OTP_BYPASS_CODE from the backend .env (default 123456).', icon: Icons.developer_mode_rounded, warning: true)
                else
                  const InfoBox('The code fills in automatically when the SMS arrives. Our team will never ask you for this code.', icon: Icons.shield_outlined, warning: true),
              ]),
            ),
            Padding(
              padding: const EdgeInsets.only(left: 10),
              child: PrimaryButton('Verify & continue', height: 54, busy: _busy, onPressed: code.length == 6 ? _verify : null),
            ),
          ]),
        ),
      ),
    );
  }
}

// ================================================================ 4 · Sign up (first login only)

class SignupScreen extends StatefulWidget {
  final String next;
  const SignupScreen({super.key, this.next = '/'});
  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends State<SignupScreen> {
  final _name = TextEditingController();
  String _intent = 'find';
  late String _city = context.read<PrefsState>().city;
  String _seller = 'pg_owner';
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _finish({bool skip = false}) async {
    final auth = context.read<AuthState>();
    final prefs = context.read<PrefsState>();
    final router = GoRouter.of(context);
    setState(() => _busy = true);
    try {
      if (!skip) {
        if (_name.text.trim().length >= 2) await auth.updateProfile(name: _name.text.trim());
        if (_intent == 'list') {
          await auth.becomeSeller(_seller);
        } else {
          await prefs.setCity(_city);
        }
      }
      await prefs.setSignupDone(true);
      router.go(!skip && _intent == 'list' ? '/seller/new' : (widget.next.startsWith('/') ? widget.next : '/'));
    } on ApiException catch (e) {
      if (mounted) showToast(context, e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthState>().user;
    final cities = context.watch<AppData>().cities;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 20, 24, 20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Expanded(
              child: ListView(children: [
                Align(alignment: Alignment.centerLeft, child: Pill.teal('${prettyPhone(user?.phone ?? '')} verified', icon: Icons.check_circle_outline_rounded, size: 13)),
                const SizedBox(height: 16),
                ScreenTitle('Welcome! Tell us a little about you', size: 28, subtitle: 'Takes 20 seconds. You can change this later in your profile.'.tr),
                const SizedBox(height: 22),
                const FieldLabel('Your name'),
                TextField(controller: _name, textCapitalization: TextCapitalization.words, autofillHints: const [AutofillHints.name], decoration: InputDecoration(hintText: 'Full name'.tr)),
                const SizedBox(height: 20),
                Text('What brings you here?'.tr, style: AppText.body(13, weight: FontWeight.w600, color: AppColors.label)),
                const SizedBox(height: 8),
                OptionTile(
                  title: 'I am looking for a place'.tr,
                  subtitle: 'PG, hostel, room or flat to rent or buy'.tr,
                  selected: _intent == 'find',
                  leading: _IntentIcon(Icons.search_rounded, _intent == 'find'),
                  onTap: () => setState(() => _intent = 'find'),
                ),
                const SizedBox(height: 8),
                OptionTile(
                  title: 'I want to list a property'.tr,
                  subtitle: 'Owner, PG / hostel, broker or builder'.tr,
                  selected: _intent == 'list',
                  leading: _IntentIcon(Icons.add_home_outlined, _intent == 'list'),
                  onTap: () => setState(() => _intent = 'list'),
                ),
                const SizedBox(height: 20),
                if (_intent == 'find') ...[
                  Text('Which city are you moving to?'.tr, style: AppText.body(13, weight: FontWeight.w600, color: AppColors.label)),
                  const SizedBox(height: 10),
                  Wrap(spacing: 8, runSpacing: 8, children: [
                    for (final c in cities) SelectChip(c.name, selected: _city == c.slug, onTap: () => setState(() => _city = c.slug)),
                  ]),
                ] else ...[
                  Text('You are a…'.tr, style: AppText.body(13, weight: FontWeight.w600, color: AppColors.label)),
                  const SizedBox(height: 10),
                  GridView.count(
                    crossAxisCount: 2,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    mainAxisSpacing: 8,
                    crossAxisSpacing: 8,
                    childAspectRatio: 3.2,
                    children: [
                      for (final (id, label) in const [('owner', 'Owner'), ('pg_owner', 'PG / Hostel'), ('broker', 'Broker'), ('builder', 'Builder')])
                        _SellerTile(label: label, selected: _seller == id, onTap: () => setState(() => _seller = id)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Text('Our team checks every listing before it goes live.'.tr, style: AppText.body(12, color: AppColors.grey)),
                ],
              ]),
            ),
            PrimaryButton(_intent == 'find' ? 'Start searching' : 'Add my first property', trailingIcon: Icons.arrow_forward_rounded, height: 54, busy: _busy, onPressed: () => _finish()),
            const SizedBox(height: 4),
            QuietButton('Skip for now', onPressed: _busy ? null : () => _finish(skip: true)),
          ]),
        ),
      ),
    );
  }
}

class _IntentIcon extends StatelessWidget {
  final IconData icon;
  final bool on;
  const _IntentIcon(this.icon, this.on);
  @override
  Widget build(BuildContext context) => Container(
        width: 44,
        height: 44,
        decoration: BoxDecoration(color: on ? AppColors.teal : AppColors.fill, borderRadius: BorderRadius.circular(12)),
        child: Icon(icon, color: on ? Colors.white : AppColors.label, size: 22),
      );
}

class _SellerTile extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _SellerTile({required this.label, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) => Material(
        color: selected ? AppColors.tealTint : Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: BorderSide(color: selected ? AppColors.teal : AppColors.border, width: selected ? 2 : 1)),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Center(child: Text(label.tr, style: AppText.body(14, weight: FontWeight.w600, color: selected ? AppColors.tealDark : AppColors.midnight))),
        ),
      );
}
