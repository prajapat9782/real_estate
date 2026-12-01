import 'dart:async';
import 'dart:io' show Directory, File, HttpClient, Platform;
import 'dart:typed_data';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:material_ui/material_ui.dart';

import '../api/api_client.dart';

/// Firebase Cloud Messaging.
///
/// Needs android/app/google-services.json and ios/Runner/GoogleService-Info.plist (kept out of git).
/// Without them Firebase init fails quietly and the app works without push notifications.
///
/// The phone is identified by its FCM registration token (getToken / onTokenRefresh), saved on the
/// backend at login. Every step logs with "[push]" so problems show in the `flutter run` console.
class PushService {
  bool _enabled = false;
  String? _fid;
  ApiClient? _api;
  StreamSubscription<String>? _sub;

  /// The FCM registration token (backend also accepts Firebase installation ids).

  /// Tap on a notification → open this route (e.g. /seller for listing approved).
  /// A tap that started the app arrives before the router exists, so it waits here until this is set.
  void Function(String route)? _onOpenRoute;
  String? _pendingRoute;
  set onOpenRoute(void Function(String route)? f) {
    _onOpenRoute = f;
    final pending = _pendingRoute;
    if (f != null && pending != null) {
      _pendingRoute = null;
      // after the first frame, so the router is mounted
      WidgetsBinding.instance.addPostFrameCallback((_) => f(pending));
    }
  }

  void _open(String route) {
    final f = _onOpenRoute;
    if (f == null) {
      _pendingRoute = route;
    } else {
      f(route);
    }
  }

  /// A message arrived while the app is open (it is also shown as a local notification).
  void Function()? onForegroundMessage;

  /// Shows FCM messages while the app is open: Android and iOS do not show them by themselves.
  final _local = FlutterLocalNotificationsPlugin();
  static const _channel = AndroidNotificationChannel(
    'propzy_updates', // same id the backend sends to and MainActivity creates
    'Updates',
    description: 'Listing approved, places you asked about, demand in your area',
    importance: Importance.high,
  );
  int _nextId = 0;

  Future<void> _initLocal() async {
    await _local.initialize(
      settings: const InitializationSettings(
        android: AndroidInitializationSettings('@drawable/ic_notification'),
        // Firebase already asks for permission
        iOS: DarwinInitializationSettings(requestAlertPermission: false, requestBadgePermission: false, requestSoundPermission: false),
      ),
      onDidReceiveNotificationResponse: (r) {
        final route = r.payload;
        if (route != null && route.isNotEmpty) _open(route);
      },
    );
    await _local.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()?.createNotificationChannel(_channel);
    // App was started by tapping one of our local notifications
    final launch = await _local.getNotificationAppLaunchDetails();
    final route = launch?.notificationResponse?.payload;
    if ((launch?.didNotificationLaunchApp ?? false) && route != null && route.isNotEmpty) _open(route);
  }

  Future<void> _showLocal(RemoteMessage m) async {
    final title = m.notification?.title ?? m.data['title'] as String? ?? '';
    final body = m.notification?.body ?? m.data['body'] as String? ?? '';
    if (title.isEmpty && body.isEmpty) return;
    // Admin broadcasts can carry a picture
    final imageUrl = m.notification?.android?.imageUrl ?? m.notification?.apple?.imageUrl ?? m.data['imageUrl'] as String?;
    final image = imageUrl == null ? null : await _download(imageUrl);
    String? imagePath;
    if (image != null && Platform.isIOS) {
      final f = File('${Directory.systemTemp.path}/propzy_push_${DateTime.now().millisecondsSinceEpoch}.jpg');
      await f.writeAsBytes(image);
      imagePath = f.path;
    }
    await _local.show(
      id: _nextId++,
      title: title,
      body: body,
      payload: _routeFor(m),
      notificationDetails: NotificationDetails(
        android: AndroidNotificationDetails(
          _channel.id,
          _channel.name,
          channelDescription: _channel.description,
          importance: Importance.high,
          priority: Priority.high,
          icon: '@drawable/ic_notification',
          color: const Color(0xFF0F766E),
          largeIcon: image != null ? ByteArrayAndroidBitmap(image) : null,
          styleInformation: image != null
              ? BigPictureStyleInformation(ByteArrayAndroidBitmap(image), hideExpandedLargeIcon: true, contentTitle: title, summaryText: body)
              : BigTextStyleInformation(body),
        ),
        iOS: DarwinNotificationDetails(
          presentAlert: true,
          presentBanner: true,
          presentList: true,
          presentSound: true,
          attachments: imagePath != null ? [DarwinNotificationAttachment(imagePath)] : null,
        ),
      ),
    );
  }

  String get _platform => Platform.isIOS ? 'ios' : 'android';

  Future<void> init() async {
    try {
      // Never block app start on Firebase (no config yet, slow network, etc.).
      await Firebase.initializeApp().timeout(const Duration(seconds: 5));
    } catch (e) {
      debugPrint('[push] disabled, Firebase did not start: $e');
      return;
    }
    final messaging = FirebaseMessaging.instance;
    _enabled = true;

    // Listen first, so nothing that arrives while the permission dialog is open is missed.
    // ignore: deprecated_member_use
    _sub = messaging.onTokenRefresh.listen((t) {
      debugPrint('[push] token refreshed');
      _gotToken(t);
    });
    FirebaseMessaging.onMessage.listen((m) {
      unawaited(_showLocal(m));
      onForegroundMessage?.call();
    });
    FirebaseMessaging.onMessageOpenedApp.listen(_handleOpen);

    try {
      await _initLocal();
      // While the app is open we show our own local notification, so iOS must not show a second one
      await messaging.setForegroundNotificationPresentationOptions(alert: false, badge: true, sound: false);
      final initial = await messaging.getInitialMessage();
      if (initial != null) _handleOpen(initial);
    } catch (e) {
      debugPrint('[push] local notifications setup failed: $e');
    }

    // The permission dialog can stay open as long as the user likes: do not wait for it here.
    unawaited(_askPermissionThenFetchToken(messaging));
  }

  Future<void> _askPermissionThenFetchToken(FirebaseMessaging messaging) async {
    try {
      final settings = await messaging.requestPermission();
      debugPrint('[push] permission: ${settings.authorizationStatus.name}');
    } catch (e) {
      debugPrint('[push] permission request failed: $e');
    }
    await _fetchToken();
  }

  /// FCM registration token for this phone. On iPhone it exists only after Apple gives an APNs token.
  Future<void> _fetchToken() async {
    final messaging = FirebaseMessaging.instance;
    for (var attempt = 1; attempt <= 5; attempt++) {
      try {
        if (Platform.isIOS) {
          var apns = await messaging.getAPNSToken();
          for (var i = 0; apns == null && i < 10; i++) {
            await Future<void>.delayed(const Duration(seconds: 1));
            apns = await messaging.getAPNSToken();
          }
          if (apns == null) throw StateError('no APNs token yet (real iPhone + APNs key in Firebase needed)');
        }
        // ignore: deprecated_member_use
        final t = await messaging.getToken();
        if (t != null && t.isNotEmpty) {
          debugPrint('[push] token ready: ${t.substring(0, 12)}…');
          _gotToken(t);
          return;
        }
      } catch (e) {
        debugPrint('[push] token attempt $attempt failed: $e');
      }
      await Future<void>.delayed(Duration(seconds: attempt * 3));
    }
  }

  void _gotToken(String t) {
    _fid = t;
    final api = _api;
    if (api != null) unawaited(_send(api));
  }

  /// Image bytes for a rich notification; null if it can not be fetched in 8 seconds.
  Future<Uint8List?> _download(String url) async {
    try {
      final client = HttpClient()..connectionTimeout = const Duration(seconds: 8);
      final res = await (await client.getUrl(Uri.parse(url))).close().timeout(const Duration(seconds: 8));
      if (res.statusCode != 200) return null;
      final bytes = <int>[];
      await for (final chunk in res.timeout(const Duration(seconds: 8))) {
        bytes.addAll(chunk);
        if (bytes.length > 2 * 1024 * 1024) return null;
      }
      client.close();
      return Uint8List.fromList(bytes);
    } catch (_) {
      return null;
    }
  }

  /// Where a notification should take the user.
  String? _routeFor(RemoteMessage m) {
    final type = m.data['type'];
    if (type == 'listing_approved' || type == 'listing_rejected') return '/seller';
    final route = m.data['route'];
    if (route is String && route.startsWith('/')) return route; // admin broadcast, area demand…
    if (m.data['propertyId'] != null) return '/property/${m.data['propertyId']}';
    return '/notifications';
  }

  void _handleOpen(RemoteMessage m) {
    final route = _routeFor(m);
    if (route != null) _open(route);
  }

  String? _sentFor;

  Future<void> _send(ApiClient api) async {
    final t = _fid;
    if (t == null || _sentFor == t) return;
    try {
      await api.post<void>('/notifications/devices', {'token': t, 'platform': _platform});
      _sentFor = t;
      debugPrint('[push] device saved on the server');
    } catch (e) {
      debugPrint('[push] could not save device on the server: $e');
    }
  }

  /// Call after login: links this device to the logged-in user on the backend.
  /// If the token is not ready yet, it is sent as soon as it arrives.
  Future<void> registerDevice(ApiClient api) async {
    if (!_enabled) {
      debugPrint('[push] not registering device: Firebase is not set up in this build');
      return;
    }
    _api = api;
    _sentFor = null; // a new login must save the device again, even with the same token
    if (_fid != null) {
      await _send(api);
    } else {
      debugPrint('[push] logged in, waiting for the token…');
    }
  }

  /// Call on logout so this device stops getting the user's notifications.
  Future<void> unregisterDevice(ApiClient api) async {
    _api = null;
    _sentFor = null;
    if (!_enabled || _fid == null) return;
    try {
      await api.delete<void>('/notifications/devices', {'token': _fid});
    } catch (_) {}
  }

  void dispose() => _sub?.cancel();
}
