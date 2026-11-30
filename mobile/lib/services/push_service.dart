import 'dart:async';
import 'dart:io' show Platform;

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:material_ui/material_ui.dart';

import '../api/api_client.dart';

/// Firebase Cloud Messaging.
///
/// Needs android/app/google-services.json and ios/Runner/GoogleService-Info.plist (kept out of git).
/// Without them Firebase init fails quietly and the app works without push notifications.
///
/// The device is identified by its Firebase Installation ID (FID), delivered by [FirebaseMessaging.onRegistered].
/// The backend sends to FIDs with firebase-admin `sendEachForMulticast({ fids })`.
class PushService {
  bool _enabled = false;
  String? _fid;
  ApiClient? _api;
  StreamSubscription<String>? _sub;

  /// Tap on a notification → open this route (e.g. /seller for listing approved).
  void Function(String route)? onOpenRoute;

  /// A message arrived while the app is open (Android does not show it by itself).
  void Function(String title, String body, String? route)? onForegroundMessage;

  String get _platform => Platform.isIOS ? 'ios' : 'android';

  Future<void> init() async {
    try {
      // Never block app start on Firebase (no config yet, slow network, etc.).
      await Firebase.initializeApp().timeout(const Duration(seconds: 5));
      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission().timeout(const Duration(seconds: 10));
      // iPhone: show the banner even when the app is open
      await messaging.setForegroundNotificationPresentationOptions(alert: true, badge: true, sound: true);
      _enabled = true;
      FirebaseMessaging.onMessage.listen((m) {
        if (Platform.isIOS) return; // iOS already showed the banner
        onForegroundMessage?.call(m.notification?.title ?? '', m.notification?.body ?? '', _routeFor(m));
      });

      // Fires on first registration and whenever the FID changes.
      _sub = messaging.onRegistered.listen((fid) {
        _fid = fid;
        final api = _api;
        if (api != null) unawaited(_send(api));
      });

      FirebaseMessaging.onMessageOpenedApp.listen(_handleOpen);
      final initial = await messaging.getInitialMessage();
      if (initial != null) _handleOpen(initial);
    } catch (e) {
      debugPrint('Push disabled: $e');
    }
  }

  /// Where a notification should take the user.
  String? _routeFor(RemoteMessage m) {
    final type = m.data['type'];
    if (type == 'listing_approved' || type == 'listing_rejected') return '/seller';
    if (type == 'area_demand' && m.data['route'] != null) return m.data['route'] as String;
    if (m.data['propertyId'] != null) return '/property/${m.data['propertyId']}';
    return '/notifications';
  }

  void _handleOpen(RemoteMessage m) {
    final route = _routeFor(m);
    if (route != null) onOpenRoute?.call(route);
  }

  Future<void> _send(ApiClient api) async {
    if (_fid == null) return;
    try {
      await api.post<void>('/notifications/devices', {'token': _fid, 'platform': _platform});
    } catch (e) {
      debugPrint('Could not register device for push: $e');
    }
  }

  /// Call after login: links this device to the logged-in user on the backend.
  Future<void> registerDevice(ApiClient api) async {
    if (!_enabled) return;
    _api = api;
    if (_fid != null) {
      await _send(api);
    } else {
      try {
        await FirebaseMessaging.instance.register(); // onRegistered will deliver the FID
      } catch (e) {
        debugPrint('FCM register failed: $e');
      }
    }
  }

  /// Call on logout so this device stops getting the user's notifications.
  Future<void> unregisterDevice(ApiClient api) async {
    _api = null;
    if (!_enabled || _fid == null) return;
    try {
      await api.delete<void>('/notifications/devices', {'token': _fid});
    } catch (_) {}
  }

  void dispose() => _sub?.cancel();
}
