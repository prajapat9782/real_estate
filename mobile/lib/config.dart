import 'dart:io' show Platform;

/// Only the base address is configured. Pass it at build/run time:
///   flutter run --dart-define=API_URL=http://192.168.1.10:3000/api/v1
///   flutter build apk --dart-define=API_URL=https://api.yourdomain.in/api/v1
class AppConfig {
  static const _apiUrlFromEnv = String.fromEnvironment('API_URL');
  static const appName = String.fromEnvironment('APP_NAME', defaultValue: 'RoomSetu');

  static String get apiUrl {
    if (_apiUrlFromEnv.isNotEmpty) return _apiUrlFromEnv;
    // Local defaults: the Android emulator reaches the host machine at 10.0.2.2,
    // the iOS simulator at localhost. A real phone needs your computer's LAN IP via --dart-define.
    return Platform.isAndroid ? 'http://10.0.2.2:3000/api/v1' : 'http://localhost:3000/api/v1';
  }
}
