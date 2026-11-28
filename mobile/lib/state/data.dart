import 'package:material_ui/material_ui.dart';

import '../api/api_client.dart';
import '../models.dart';

/// Data that many screens share and that rarely changes: cities, support contact, unread count.
class AppData extends ChangeNotifier {
  final ApiClient api;
  AppData(this.api);

  List<City> cities = [];
  SupportInfo? support;
  int unread = 0;

  Future<void> load() async {
    try {
      final list = await api.get<List<dynamic>>('/meta/cities');
      cities = list.map((e) => City.fromJson(e as Map<String, dynamic>)).toList();
    } catch (_) {}
    try {
      support = SupportInfo.fromJson(await api.get<Map<String, dynamic>>('/meta/support'));
    } catch (_) {}
    notifyListeners();
  }

  City? city(String slug) {
    for (final c in cities) {
      if (c.slug == slug) return c;
    }
    return null;
  }

  Future<void> refreshUnread() async {
    try {
      final res = await api.get<Map<String, dynamic>>('/notifications', query: {'limit': 1});
      unread = (res['unread'] as num).toInt();
      notifyListeners();
    } catch (_) {}
  }

  void clearUnread() {
    unread = 0;
    notifyListeners();
  }
}
