import 'package:material_ui/material_ui.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../services/push_service.dart';

class AuthState extends ChangeNotifier {
  final ApiClient api;
  final PushService push;
  Profile? user;
  bool ready = false;

  AuthState(this.api, this.push) {
    api.onSessionExpired = () {
      user = null;
      notifyListeners();
    };
  }

  bool get loggedIn => user != null;

  Future<void> init() async {
    await api.tokens.load();
    if (api.tokens.hasSession) await reload();
    ready = true;
    notifyListeners();
  }

  Future<void> reload() async {
    try {
      user = Profile.fromJson(await api.get<Map<String, dynamic>>('/users/me'));
      await push.registerDevice(api);
    } on ApiException catch (e) {
      if (e.status == 401 || e.status == 403) {
        await api.tokens.clear();
        user = null;
      }
    }
    notifyListeners();
  }

  /// Returns resend cooldown seconds and whether local OTP bypass is on.
  Future<({int resendAfter, bool devBypass})> requestOtp(String phone) async {
    final res = await api.post<Map<String, dynamic>>('/auth/otp/request', {'phone': phone});
    return (resendAfter: (res['resendAfterSeconds'] as num).toInt(), devBypass: res['devBypass'] == true);
  }

  Future<void> verifyOtp(String phone, String code) async {
    final res = await api.post<Map<String, dynamic>>('/auth/otp/verify', {'phone': phone, 'code': code});
    await api.tokens.save(res['accessToken'] as String, res['refreshToken'] as String);
    await reload();
  }

  Future<void> becomeSeller(String sellerType) async {
    user = Profile.fromJson(await api.post<Map<String, dynamic>>('/users/me/seller-role', {'sellerType': sellerType}));
    notifyListeners();
  }

  Future<void> updateProfile({String? name, String? email}) async {
    user = Profile.fromJson(await api.patch<Map<String, dynamic>>('/users/me', {
      if (name != null && name.isNotEmpty) 'name': name,
      if (email != null && email.isNotEmpty) 'email': email,
    }));
    notifyListeners();
  }

  Future<void> logout() async {
    await push.unregisterDevice(api);
    final refresh = api.tokens.refresh;
    if (refresh != null) {
      try {
        await api.post<void>('/auth/logout', {'refreshToken': refresh});
      } catch (_) {}
    }
    await api.tokens.clear();
    user = null;
    notifyListeners();
  }

  Future<void> deleteAccount() async {
    await api.delete<void>('/users/me');
    await api.tokens.clear();
    user = null;
    notifyListeners();
  }
}
