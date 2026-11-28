import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../state/auth_state.dart';

class LoginScreen extends StatefulWidget {
  final String next;
  const LoginScreen({super.key, required this.next});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _phone = TextEditingController();
  final _code = TextEditingController();
  bool _otpSent = false;
  bool _busy = false;
  bool _devBypass = false;
  String? _error;
  int _wait = 0;
  Timer? _timer;

  @override
  void dispose() {
    _timer?.cancel();
    _phone.dispose();
    _code.dispose();
    super.dispose();
  }

  void _startTimer(int seconds) {
    _timer?.cancel();
    setState(() => _wait = seconds);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_wait <= 1) t.cancel();
      if (mounted) setState(() => _wait = _wait - 1);
    });
  }

  Future<void> _run(Future<void> Function() fn) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await fn();
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _send() => _run(() async {
        final res = await context.read<AuthState>().requestOtp(_phone.text);
        setState(() {
          _otpSent = true;
          _devBypass = res.devBypass;
        });
        _startTimer(res.resendAfter);
      });

  Future<void> _verify() => _run(() async {
        await context.read<AuthState>().verifyOtp(_phone.text, _code.text);
        if (!mounted) return;
        if (context.canPop()) {
          context.pop();
        } else {
          context.go(widget.next.startsWith('/') ? widget.next : '/');
        }
      });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Login')),
      body: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          Text(_otpSent ? 'Enter the 6-digit OTP sent to +91 ${_phone.text}' : 'Login with your mobile number',
              style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 16),
          if (!_otpSent)
            TextField(
              controller: _phone,
              autofocus: true,
              keyboardType: TextInputType.phone,
              maxLength: 10,
              decoration: const InputDecoration(prefixText: '+91 ', labelText: 'Mobile number'),
              onChanged: (_) => setState(() {}),
            )
          else ...[
            if (_devBypass)
              Container(
                padding: const EdgeInsets.all(8),
                margin: const EdgeInsets.only(bottom: 12),
                color: Colors.amber.shade50,
                child: const Text('Local mode: no SMS sent. Use OTP_BYPASS_CODE from backend .env (default 123456).', style: TextStyle(fontSize: 12)),
              ),
            TextField(
              controller: _code,
              autofocus: true,
              keyboardType: TextInputType.number,
              maxLength: 6,
              autofillHints: const [AutofillHints.oneTimeCode],
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 22, letterSpacing: 8),
              decoration: const InputDecoration(labelText: 'OTP'),
              onChanged: (_) => setState(() {}),
            ),
          ],
          const SizedBox(height: 8),
          FilledButton(
            onPressed: _busy
                ? null
                : !_otpSent
                    ? (_phone.text.length == 10 ? _send : null)
                    : (_code.text.length == 6 ? _verify : null),
            child: Text(_busy ? 'Please wait…' : (_otpSent ? 'Verify & continue' : 'Send OTP')),
          ),
          if (_otpSent) ...[
            TextButton(onPressed: _wait > 0 || _busy ? null : _send, child: Text(_wait > 0 ? 'Resend OTP in ${_wait}s' : 'Resend OTP')),
            TextButton(onPressed: () => setState(() => _otpSent = false), child: const Text('Change number')),
          ],
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: Colors.red))),
        ],
      ),
    );
  }
}
