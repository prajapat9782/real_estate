import 'package:google_fonts/google_fonts.dart';
import 'package:material_ui/material_ui.dart';

/// Midnight + Teal + Saffron theme (design canvas "RoomSetu App Screens").
///
/// Rules: midnight = the one main action per screen, teal = brand / selected / links,
/// saffron = small highlights (always with dark text), red only for delete.
class AppColors {
  static const midnight = Color(0xFF111827);
  static const teal = Color(0xFF0F766E);
  static const tealDark = Color(0xFF115E59);
  static const tealDeep = Color(0xFF134E4A);
  static const tealTint = Color(0xFFE6F4F1);
  static const tealSoft = Color(0xFFF4FAF8);
  static const focusRing = Color(0xFFCCEBE6);
  static const tealLine = Color(0xFF99CFC6);
  static const saffron = Color(0xFFF59E0B);
  static const saffronTint = Color(0xFFFEF3C7);
  static const saffronSoft = Color(0xFFFFFBEB);
  static const saffronText = Color(0xFF92400E);
  static const saffronDeep = Color(0xFF78350F);
  static const saffronLine = Color(0xFFF5C66A);
  static const grey = Color(0xFF4B5563);
  static const greyMid = Color(0xFF6B7280);
  static const greyLight = Color(0xFF9CA3AF);
  static const border = Color(0xFFD1D5DB);
  static const line = Color(0xFFE5E7EB);
  static const hairline = Color(0xFFF1F3F6);
  static const fill = Color(0xFFF3F4F6);
  static const ground = Color(0xFFF7F8FA);
  static const greenTint = Color(0xFFDCFCE7);
  static const greenText = Color(0xFF166534);
  static const red = Color(0xFFB91C1C);
  static const redTint = Color(0xFFFEE2E2);
  static const redSoft = Color(0xFFFEF2F2);
  static const label = Color(0xFF374151);
  static const scrim = Color(0x8C111827);
}

class AppText {
  /// Space Grotesk for headings and prices.
  static TextStyle display(double size, {FontWeight weight = FontWeight.w700, Color color = AppColors.midnight, double? height}) =>
      GoogleFonts.spaceGrotesk(fontSize: size, fontWeight: weight, color: color, height: height, letterSpacing: size >= 22 ? -0.4 : 0);

  /// Inter for everything else.
  static TextStyle body(double size, {FontWeight weight = FontWeight.w400, Color color = AppColors.midnight, double? height}) =>
      GoogleFonts.inter(fontSize: size, fontWeight: weight, color: color, height: height);
}

ThemeData buildTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.teal,
      primary: AppColors.teal,
      onPrimary: Colors.white,
      surface: Colors.white,
      error: AppColors.red,
    ),
    scaffoldBackgroundColor: Colors.white,
  );
  return base.copyWith(
    textTheme: GoogleFonts.interTextTheme(base.textTheme).apply(bodyColor: AppColors.midnight, displayColor: AppColors.midnight),
    appBarTheme: const AppBarTheme(backgroundColor: Colors.white, surfaceTintColor: Colors.white, elevation: 0, foregroundColor: AppColors.midnight),
    dividerColor: AppColors.hairline,
    splashFactory: InkSparkle.splashFactory,
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
      hintStyle: AppText.body(15, color: AppColors.greyLight),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: AppColors.border)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: AppColors.border)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: AppColors.teal, width: 2)),
      errorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: AppColors.red)),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.midnight,
      contentTextStyle: AppText.body(14, color: Colors.white),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
  );
}
