import 'dart:convert';

import 'package:flutter/services.dart' show rootBundle;
import 'package:flutter/widgets.dart';

/// Tiny translator. English text is the key; Hindi lives in assets/i18n/hi.json.
/// A missing Hindi line falls back to English, so nothing ever shows blank.
class I18n {
  static String lang = 'en';
  static Map<String, String> _hi = const {};

  static Future<void> load() async {
    try {
      final raw = await rootBundle.loadString('assets/i18n/hi.json');
      _hi = (jsonDecode(raw) as Map<String, dynamic>).map((k, v) => MapEntry(k, v as String));
    } catch (_) {
      _hi = const {};
    }
  }

  /// Switch language and rebuild every widget on screen (const widgets included),
  /// so open screens and sheets change at once without losing their place.
  static void setLang(String value) {
    lang = value;
    void rebuild(Element e) {
      e.markNeedsBuild();
      e.visitChildren(rebuild);
    }

    WidgetsBinding.instance.rootElement?.visitChildren(rebuild);
  }

  static String t(String text, [Map<String, Object?>? vars]) {
    var out = lang == 'hi' ? (_hi[text] ?? text) : text;
    if (vars != null) {
      vars.forEach((k, v) => out = out.replaceAll('{$k}', '$v'));
    }
    return out;
  }
}

extension Tr on String {
  /// 'Saved'.tr → 'सेव की गई' when Hindi is on.
  String get tr => I18n.t(this);

  /// '{n} places'.trf({'n': 3})
  String trf(Map<String, Object?> vars) => I18n.t(this, vars);
}
