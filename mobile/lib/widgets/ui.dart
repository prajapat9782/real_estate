import 'dart:ui' show ImageFilter;

import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import '../i18n/i18n.dart';

// ---------------------------------------------------------------- buttons

/// The one main action on a screen (midnight).
class PrimaryButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final IconData? trailingIcon;
  final bool busy;
  final Color color;
  final double height;
  const PrimaryButton(this.label, {super.key, this.onPressed, this.icon, this.trailingIcon, this.busy = false, this.color = AppColors.midnight, this.height = 52});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: height,
      child: FilledButton(
        onPressed: busy ? null : onPressed,
        style: FilledButton.styleFrom(
          backgroundColor: color,
          foregroundColor: Colors.white,
          disabledBackgroundColor: color.withValues(alpha: 0.4),
          disabledForegroundColor: Colors.white,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: AppText.body(15, weight: FontWeight.w600),
          padding: const EdgeInsets.symmetric(horizontal: 18),
        ),
        child: busy
            ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white))
            : Row(mainAxisSize: MainAxisSize.min, children: [
                if (icon != null) ...[Icon(icon, size: 19), const SizedBox(width: 8)],
                Flexible(child: Text(label.tr, overflow: TextOverflow.ellipsis)),
                if (trailingIcon != null) ...[const SizedBox(width: 8), Icon(trailingIcon, size: 19)],
              ]),
      ),
    );
  }
}

/// Outline button (secondary action).
class SecondaryButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final Color color;
  final double height;
  const SecondaryButton(this.label, {super.key, this.onPressed, this.icon, this.color = AppColors.midnight, this.height = 52});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: height,
      child: OutlinedButton(
        onPressed: onPressed,
        style: OutlinedButton.styleFrom(
          foregroundColor: color,
          side: const BorderSide(color: AppColors.border),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: AppText.body(15, weight: FontWeight.w600),
          padding: const EdgeInsets.symmetric(horizontal: 18),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Icon(icon, size: 19), const SizedBox(width: 8)],
          Flexible(child: Text(label.tr, overflow: TextOverflow.ellipsis)),
        ]),
      ),
    );
  }
}

/// Quiet text action ("Skip for now", "Clear all").
class QuietButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final Color color;
  final bool underline;
  const QuietButton(this.label, {super.key, this.onPressed, this.color = AppColors.tealDark, this.underline = false});

  @override
  Widget build(BuildContext context) => TextButton(
        onPressed: onPressed,
        style: TextButton.styleFrom(
          foregroundColor: color,
          minimumSize: const Size(44, 44),
          textStyle: AppText.body(15, weight: FontWeight.w600).copyWith(decoration: underline ? TextDecoration.underline : null),
        ),
        child: Text(label.tr),
      );
}

/// Round white icon button (back, share, save on photos).
class CircleIconButton extends StatelessWidget {
  final IconData icon;
  final VoidCallback? onPressed;
  final String tooltip;
  final Color? iconColor;
  final bool shadow;
  final Color background;
  final bool outlined;
  const CircleIconButton(this.icon, {super.key, required this.tooltip, this.onPressed, this.iconColor, this.shadow = false, this.background = Colors.white, this.outlined = false});

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: tooltip.tr,
        child: Tooltip(
          message: tooltip.tr,
          child: Material(
            color: background,
            shape: CircleBorder(side: outlined ? const BorderSide(color: AppColors.line) : BorderSide.none),
            elevation: shadow ? 3 : 0,
            shadowColor: const Color(0x33111827),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: onPressed,
              child: SizedBox(width: 44, height: 44, child: Icon(icon, size: 21, color: iconColor ?? AppColors.midnight)),
            ),
          ),
        ),
      );
}

/// Back arrow used at the top of pushed screens.
class BackArrow extends StatelessWidget {
  final VoidCallback? onPressed;
  final IconData icon;
  const BackArrow({super.key, this.onPressed, this.icon = Icons.arrow_back_ios_new_rounded});

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.centerLeft,
        child: Padding(
          padding: const EdgeInsets.only(left: 0),
          child: IconButton(
            tooltip: (icon == Icons.close_rounded ? 'Close' : 'Back').tr,
            onPressed: onPressed ?? () => Navigator.of(context).maybePop(),
            icon: Icon(icon, size: 22, color: AppColors.midnight),
            style: IconButton.styleFrom(minimumSize: const Size(44, 44)),
          ),
        ),
      );
}

// ---------------------------------------------------------------- pills, chips, tabs

class Pill extends StatelessWidget {
  final String text;
  final Color bg;
  final Color fg;
  final IconData? icon;
  final double size;
  const Pill(this.text, {super.key, this.bg = AppColors.fill, this.fg = AppColors.label, this.icon, this.size = 12});

  const Pill.teal(this.text, {super.key, this.icon, this.size = 12})
      : bg = AppColors.tealTint,
        fg = AppColors.tealDark;
  const Pill.saffron(this.text, {super.key, this.icon, this.size = 12})
      : bg = AppColors.saffron,
        fg = AppColors.midnight;
  const Pill.saffronTint(this.text, {super.key, this.icon, this.size = 12})
      : bg = AppColors.saffronTint,
        fg = AppColors.saffronText;
  const Pill.green(this.text, {super.key, this.icon, this.size = 12})
      : bg = AppColors.greenTint,
        fg = AppColors.greenText;

  @override
  Widget build(BuildContext context) => Container(
        padding: EdgeInsets.fromLTRB(icon != null ? 8 : 10, 4, 10, 4),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Icon(icon, size: size + 2, color: fg), const SizedBox(width: 4)],
          Text(text.tr, style: AppText.body(size, weight: FontWeight.w600, color: fg)),
        ]),
      );
}

/// Round chip that can be selected (city, budget, filter).
class SelectChip extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;
  final bool dark;
  const SelectChip(this.label, {super.key, required this.selected, required this.onTap, this.dark = false});

  @override
  Widget build(BuildContext context) {
    final on = dark ? AppColors.midnight : AppColors.teal;
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? on : Colors.white,
        shape: StadiumBorder(side: BorderSide(color: selected ? on : AppColors.border)),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 44),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Center(
                widthFactor: 1,
                child: Text(label.tr, style: AppText.body(14, weight: FontWeight.w600, color: selected ? Colors.white : AppColors.midnight)),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Grey track with a white raised pill for the selected option (Rent / PG / Buy).
class SegmentedTabs<T> extends StatelessWidget {
  final List<(T, String)> options;
  final T value;
  final ValueChanged<T> onChanged;
  final double height;
  const SegmentedTabs({super.key, required this.options, required this.value, required this.onChanged, this.height = 44});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(color: AppColors.fill, borderRadius: BorderRadius.circular(12)),
        child: Row(children: [
          for (final (v, label) in options)
            Expanded(
              child: Semantics(
                button: true,
                selected: v == value,
                child: GestureDetector(
                  onTap: () => onChanged(v),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 180),
                    height: height - 8,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: v == value ? Colors.white : Colors.transparent,
                      borderRadius: BorderRadius.circular(9),
                      boxShadow: v == value ? const [BoxShadow(color: Color(0x1F111827), blurRadius: 3, offset: Offset(0, 1))] : null,
                    ),
                    child: Text(label.tr, style: AppText.body(14, weight: FontWeight.w600, color: v == value ? AppColors.midnight : AppColors.grey)),
                  ),
                ),
              ),
            ),
        ]),
      );
}

/// Big selectable card with a radio dot (signup intent, city, language).
class OptionTile extends StatelessWidget {
  final String title;
  final String? subtitle;
  final bool selected;
  final VoidCallback onTap;
  final Widget? leading;
  final double minHeight;
  /// Shows a chevron instead of a radio dot: for tiles that do something rather than pick an option.
  final bool action;
  const OptionTile({super.key, required this.title, this.subtitle, required this.selected, required this.onTap, this.leading, this.minHeight = 64, this.action = false});

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: action ? null : selected,
        child: Material(
          color: selected ? AppColors.tealTint : Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: BorderSide(color: selected ? AppColors.teal : AppColors.border, width: selected ? 2 : 1),
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: onTap,
            child: Container(
              constraints: BoxConstraints(minHeight: minHeight),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(children: [
                if (leading != null) ...[leading!, const SizedBox(width: 12)],
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                    Text(title.tr, style: AppText.body(15, weight: FontWeight.w600)),
                    if (subtitle != null) ...[const SizedBox(height: 2), Text(subtitle!.tr, style: AppText.body(13, color: AppColors.grey))],
                  ]),
                ),
                const SizedBox(width: 8),
                if (action) const Icon(Icons.chevron_right_rounded, color: AppColors.greyLight) else RadioDot(selected: selected),
              ]),
            ),
          ),
        ),
      );
}

class RadioDot extends StatelessWidget {
  final bool selected;
  const RadioDot({super.key, required this.selected});

  @override
  Widget build(BuildContext context) => AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        width: 20,
        height: 20,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: selected ? AppColors.teal : AppColors.greyLight, width: selected ? 6 : 2),
        ),
      );
}

/// Teal switch row ("Food included").
class SwitchRow extends StatelessWidget {
  final String label;
  final String? hint;
  final bool value;
  final ValueChanged<bool> onChanged;
  final bool divider;
  const SwitchRow({super.key, required this.label, this.hint, required this.value, required this.onChanged, this.divider = true});

  @override
  Widget build(BuildContext context) => MergeSemantics(
        child: InkWell(
          onTap: () => onChanged(!value),
          child: Container(
            constraints: const BoxConstraints(minHeight: 60),
            decoration: BoxDecoration(border: divider ? const Border(bottom: BorderSide(color: AppColors.hairline)) : null),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                  Text(label.tr, style: AppText.body(15, weight: FontWeight.w600)),
                  if (hint != null) ...[const SizedBox(height: 2), Text(hint!.tr, style: AppText.body(12, color: AppColors.grey))],
                ]),
              ),
              Switch(
                value: value,
                onChanged: onChanged,
                activeThumbColor: Colors.white,
                activeTrackColor: AppColors.teal,
                inactiveThumbColor: Colors.white,
                inactiveTrackColor: AppColors.border,
                trackOutlineColor: const WidgetStatePropertyAll(Colors.transparent),
              ),
            ]),
          ),
        ),
      );
}

/// 4-segment progress used in the add-property flow.
class StepBar extends StatelessWidget {
  final int step;
  final int total;
  const StepBar({super.key, required this.step, this.total = 4});

  @override
  Widget build(BuildContext context) => Row(children: [
        for (var i = 0; i < total; i++) ...[
          if (i > 0) const SizedBox(width: 6),
          Expanded(
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 250),
              height: 4,
              decoration: BoxDecoration(color: i < step ? AppColors.teal : AppColors.line, borderRadius: BorderRadius.circular(999)),
            ),
          ),
        ],
      ]);
}

// ---------------------------------------------------------------- text & sections

class ScreenTitle extends StatelessWidget {
  final String title;
  final String? subtitle;
  final double size;
  const ScreenTitle(this.title, {super.key, this.subtitle, this.size = 28});

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(title.tr, style: AppText.display(size, height: 1.15)),
        if (subtitle != null) ...[const SizedBox(height: 6), Text(subtitle!.tr, style: AppText.body(14, color: AppColors.grey, height: 1.5))],
      ]);
}

class SectionLabel extends StatelessWidget {
  final String text;
  const SectionLabel(this.text, {super.key});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Text(I18n.lang == 'hi' ? text.tr : text.toUpperCase(), style: AppText.body(12, weight: FontWeight.w600, color: AppColors.grey).copyWith(letterSpacing: 0.6)),
      );
}

class FieldLabel extends StatelessWidget {
  final String text;
  final String? optional;
  const FieldLabel(this.text, {super.key, this.optional});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 6),
        child: Text.rich(TextSpan(children: [
          TextSpan(text: text.tr, style: AppText.body(14, weight: FontWeight.w600)),
          if (optional != null) TextSpan(text: ' (${optional!.tr})', style: AppText.body(14, color: AppColors.grey)),
        ])),
      );
}

/// Tinted info box (teal = reassurance, saffron = safety warning).
class InfoBox extends StatelessWidget {
  final String text;
  final IconData icon;
  final bool warning;
  const InfoBox(this.text, {super.key, this.icon = Icons.verified_user_outlined, this.warning = false});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: warning ? AppColors.saffronTint : AppColors.tealTint, borderRadius: BorderRadius.circular(14)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, size: 20, color: warning ? AppColors.saffronText : AppColors.teal),
          const SizedBox(width: 12),
          Expanded(child: Text(text.tr, style: AppText.body(13, color: warning ? AppColors.saffronDeep : AppColors.tealDeep, height: 1.45))),
        ]),
      );
}

/// Icon in a tinted circle with a soft outer ring (dialogs, empty states).
class IconBadge extends StatelessWidget {
  final IconData icon;
  final Color solid;
  final Color tint;
  final Color ring;
  final Color iconColor;
  final double size;
  const IconBadge(this.icon, {super.key, this.solid = AppColors.teal, this.tint = AppColors.tealTint, this.ring = AppColors.tealSoft, this.iconColor = Colors.white, this.size = 72});

  const IconBadge.saffron(this.icon, {super.key, this.size = 72})
      : solid = AppColors.saffron,
        tint = AppColors.saffronTint,
        ring = AppColors.saffronSoft,
        iconColor = AppColors.midnight;
  const IconBadge.red(this.icon, {super.key, this.size = 72})
      : solid = AppColors.red,
        tint = AppColors.redTint,
        ring = AppColors.redSoft,
        iconColor = Colors.white;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(color: tint, shape: BoxShape.circle, boxShadow: [BoxShadow(color: ring, spreadRadius: 8)]),
        alignment: Alignment.center,
        child: Container(
          width: size * 0.66,
          height: size * 0.66,
          decoration: BoxDecoration(color: solid, shape: BoxShape.circle),
          child: Icon(icon, color: iconColor, size: size * 0.32),
        ),
      );
}

/// Loading / error / empty states.
class StateView extends StatelessWidget {
  final String message;
  final IconData icon;
  final VoidCallback? onRetry;
  final String retryLabel;
  const StateView({super.key, required this.message, this.icon = Icons.info_outline, this.onRetry, this.retryLabel = 'Try again'});

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            IconBadge(icon, solid: AppColors.fill, tint: AppColors.ground, ring: Colors.white, iconColor: AppColors.grey, size: 76),
            const SizedBox(height: 20),
            Text(message.tr, textAlign: TextAlign.center, style: AppText.body(15, color: AppColors.grey, height: 1.5)),
            if (onRetry != null) ...[const SizedBox(height: 16), SecondaryButton(retryLabel, onPressed: onRetry, height: 44)],
          ]),
        ),
      );
}

/// Soft coloured block with a line drawing of a building, used until real photos exist.
class PhotoPlaceholder extends StatelessWidget {
  final int seed;
  final double iconSize;
  const PhotoPlaceholder({super.key, this.seed = 0, this.iconSize = 56});

  static const _tones = [
    (AppColors.tealTint, AppColors.tealLine),
    (AppColors.saffronTint, AppColors.saffronLine),
    (AppColors.hairline, Color(0xFFC4CAD3)),
  ];

  @override
  Widget build(BuildContext context) {
    final (bg, line) = _tones[seed.abs() % _tones.length];
    return Container(color: bg, alignment: Alignment.center, child: Icon(Icons.apartment_rounded, size: iconSize, color: line));
  }
}

// ---------------------------------------------------------------- dialogs & sheets

/// Rounded floating bottom sheet over a blurred, darkened screen.
Future<T?> showAppSheet<T>(BuildContext context, {required WidgetBuilder builder, bool scrollable = false}) {
  return showModalBottomSheet<T>(
    context: context,
    // Root navigator: the sheet covers the bottom bar too, and works even when a tab was opened by a deep link.
    useRootNavigator: true,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    barrierColor: Colors.transparent,
    builder: (ctx) => _Blurred(
      onDismiss: () => Navigator.of(ctx).pop(),
      child: Align(
        alignment: Alignment.bottomCenter,
        child: Padding(
          padding: EdgeInsets.fromLTRB(8, 0, 8, 8 + MediaQuery.of(ctx).viewInsets.bottom),
          child: Material(
            color: Colors.white,
            borderRadius: BorderRadius.circular(28),
            clipBehavior: Clip.antiAlias,
            elevation: 12,
            shadowColor: const Color(0x40111827),
            child: SafeArea(
              top: false,
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                const SizedBox(height: 10),
                Container(width: 40, height: 4, decoration: BoxDecoration(color: AppColors.border, borderRadius: BorderRadius.circular(999))),
                Flexible(child: builder(ctx)),
              ]),
            ),
          ),
        ),
      ),
    ),
  );
}

/// Centred card dialog for big moments (success, permission, log out).
Future<T?> showAppDialog<T>(BuildContext context, {required WidgetBuilder builder, bool dismissible = true}) {
  return showGeneralDialog<T>(
    context: context,
    barrierDismissible: false,
    barrierColor: Colors.transparent,
    transitionDuration: const Duration(milliseconds: 220),
    pageBuilder: (ctx, _, _) => _Blurred(
      strong: true,
      onDismiss: dismissible ? () => Navigator.of(ctx).pop() : null,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Material(
              color: Colors.white,
              borderRadius: BorderRadius.circular(28),
              clipBehavior: Clip.antiAlias,
              elevation: 16,
              shadowColor: const Color(0x59111827),
              child: builder(ctx),
            ),
          ),
        ),
      ),
    ),
    transitionBuilder: (ctx, anim, _, child) => FadeTransition(
      opacity: anim,
      child: ScaleTransition(scale: Tween(begin: 0.96, end: 1.0).animate(CurvedAnimation(parent: anim, curve: Curves.easeOutCubic)), child: child),
    ),
  );
}

class _Blurred extends StatelessWidget {
  final Widget child;
  final VoidCallback? onDismiss;
  final bool strong;
  const _Blurred({required this.child, this.onDismiss, this.strong = false});

  @override
  Widget build(BuildContext context) => Stack(children: [
        Positioned.fill(
          child: GestureDetector(
            onTap: onDismiss,
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: strong ? 8 : 6, sigmaY: strong ? 8 : 6),
              child: Container(color: strong ? const Color(0x99111827) : AppColors.scrim),
            ),
          ),
        ),
        child,
      ]);
}

void showToast(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message.tr)));
}
