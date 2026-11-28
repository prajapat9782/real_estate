import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../i18n/i18n.dart';

class SavedPlace {
  final String name;
  final double lat;
  final double lng;
  const SavedPlace(this.name, this.lat, this.lng);
}

/// Small on-device settings: chosen city, coaching/college location, language, first-run flags.
class PrefsState extends ChangeNotifier {
  late SharedPreferences _p;

  String city = 'kota';
  SavedPlace? coaching;
  String language = 'en';
  bool onboarded = false;
  bool signupDone = false;
  bool locationAsked = false;

  Future<void> load() async {
    _p = await SharedPreferences.getInstance();
    city = _p.getString('city') ?? 'kota';
    language = _p.getString('language') ?? 'en';
    I18n.lang = language;
    onboarded = _p.getBool('onboarded') ?? false;
    signupDone = _p.getBool('signupDone') ?? false;
    locationAsked = _p.getBool('locationAsked') ?? false;
    final name = _p.getString('coachingName');
    final lat = _p.getDouble('coachingLat');
    final lng = _p.getDouble('coachingLng');
    if (name != null && lat != null && lng != null) coaching = SavedPlace(name, lat, lng);
  }

  Future<void> setCity(String v) async {
    city = v;
    await _p.setString('city', v);
    notifyListeners();
  }

  Future<void> setCoaching(SavedPlace? v) async {
    coaching = v;
    if (v == null) {
      await _p.remove('coachingName');
      await _p.remove('coachingLat');
      await _p.remove('coachingLng');
    } else {
      await _p.setString('coachingName', v.name);
      await _p.setDouble('coachingLat', v.lat);
      await _p.setDouble('coachingLng', v.lng);
    }
    notifyListeners();
  }

  Future<void> setLanguage(String v) async {
    language = v;
    I18n.setLang(v);
    await _p.setString('language', v);
    notifyListeners();
  }

  Future<void> setOnboarded() async {
    onboarded = true;
    await _p.setBool('onboarded', true);
    notifyListeners();
  }

  Future<void> setSignupDone(bool v) async {
    signupDone = v;
    await _p.setBool('signupDone', v);
    notifyListeners();
  }

  Future<void> setLocationAsked() async {
    locationAsked = true;
    await _p.setBool('locationAsked', true);
  }
}
