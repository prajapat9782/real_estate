import 'dart:math';
import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../config.dart';
import '../i18n/i18n.dart';

class ApiException implements Exception {
  final int? status;
  final String message;
  ApiException(this.status, this.message);

  @override
  String toString() => message;
}

/// Tokens live in the Keychain (iOS) / Keystore-backed storage (Android).
class TokenStore {
  static const _storage = FlutterSecureStorage();
  static const _access = 'access_token';
  static const _refresh = 'refresh_token';

  String? _accessCache;
  String? _refreshCache;

  /// Random id for this install, so a guest searching five times counts as one person in area demand.
  /// Not linked to anything personal.
  String? deviceId;

  Future<void> load() async {
    _accessCache = await _storage.read(key: _access);
    _refreshCache = await _storage.read(key: _refresh);
    deviceId = await _storage.read(key: 'device_id');
    if (deviceId == null) {
      final r = Random.secure();
      deviceId = List.generate(16, (_) => r.nextInt(256).toRadixString(16).padLeft(2, '0')).join();
      await _storage.write(key: 'device_id', value: deviceId);
    }
  }

  String? get access => _accessCache;
  String? get refresh => _refreshCache;
  bool get hasSession => _refreshCache != null;

  Future<void> save(String access, String refresh) async {
    _accessCache = access;
    _refreshCache = refresh;
    await _storage.write(key: _access, value: access);
    await _storage.write(key: _refresh, value: refresh);
  }

  Future<void> clear() async {
    _accessCache = null;
    _refreshCache = null;
    await _storage.delete(key: _access);
    await _storage.delete(key: _refresh);
  }
}

/// Dio client: adds the access token, and on 401 refreshes once (shared between parallel requests) and retries.
class ApiClient {
  final TokenStore tokens;
  late final Dio dio;
  Completer<bool>? _refreshing;

  /// Called when the session can't be refreshed (user must log in again).
  void Function()? onSessionExpired;

  ApiClient(this.tokens) {
    dio = Dio(BaseOptions(
      baseUrl: AppConfig.apiUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 30),
    ));
    dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) {
        final t = tokens.access;
        if (t != null && options.extra['noAuth'] != true) options.headers['Authorization'] = 'Bearer $t';
        final device = tokens.deviceId;
        if (device != null) options.headers['X-Device-Id'] = device;
        handler.next(options);
      },
      onError: (err, handler) async {
        final isAuthCall = err.requestOptions.path.startsWith('/auth/');
        if (err.response?.statusCode == 401 && !isAuthCall && tokens.hasSession && err.requestOptions.extra['retried'] != true) {
          if (await _refresh()) {
            final opts = err.requestOptions
              ..extra['retried'] = true
              ..headers['Authorization'] = 'Bearer ${tokens.access}';
            try {
              return handler.resolve(await dio.fetch(opts));
            } on DioException catch (e) {
              return handler.next(e);
            }
          }
        }
        handler.next(err);
      },
    ));
  }

  Future<bool> _refresh() async {
    if (_refreshing != null) return _refreshing!.future;
    final c = _refreshing = Completer<bool>();
    try {
      final res = await dio.post<Map<String, dynamic>>(
        '/auth/refresh',
        data: {'refreshToken': tokens.refresh},
        options: Options(extra: {'noAuth': true}),
      );
      await tokens.save(res.data!['accessToken'] as String, res.data!['refreshToken'] as String);
      c.complete(true);
    } catch (_) {
      await tokens.clear();
      onSessionExpired?.call();
      c.complete(false);
    } finally {
      _refreshing = null;
    }
    return c.future;
  }

  Future<T> _wrap<T>(Future<Response<dynamic>> Function() call) async {
    try {
      final res = await call();
      return res.data as T;
    } on DioException catch (e) {
      final data = e.response?.data;
      var msg = 'Network error. Check your internet connection.'.tr;
      if (data is Map && data['message'] != null) {
        msg = data['message'] is List ? (data['message'] as List).join(', ') : data['message'].toString();
      } else if (e.response != null) {
        msg = 'Something went wrong ({code})'.trf({'code': e.response!.statusCode});
      }
      throw ApiException(e.response?.statusCode, msg);
    }
  }

  Future<T> get<T>(String path, {Map<String, dynamic>? query}) => _wrap(() => dio.get(path, queryParameters: query));
  Future<T> post<T>(String path, [Object? body]) => _wrap(() => dio.post(path, data: body));
  Future<T> patch<T>(String path, [Object? body]) => _wrap(() => dio.patch(path, data: body));
  Future<T> put<T>(String path, [Object? body]) => _wrap(() => dio.put(path, data: body));
  Future<T> delete<T>(String path, [Object? body]) => _wrap(() => dio.delete(path, data: body));
}
