import 'package:cached_network_image/cached_network_image.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../state/auth_state.dart';
import '../theme.dart';
import '../utils/format.dart';
import 'ui.dart';
import '../i18n/i18n.dart';

/// Main listing card: photo with Verified / distance / save, then title, price, place and tags.
class PropertyCard extends StatefulWidget {
  final Property p;
  final bool dimmed;
  final String? statusLabel;
  final ValueChanged<bool>? onSavedChanged;
  const PropertyCard({super.key, required this.p, this.dimmed = false, this.statusLabel, this.onSavedChanged});

  @override
  State<PropertyCard> createState() => _PropertyCardState();
}

class _PropertyCardState extends State<PropertyCard> {
  late bool _saved = widget.p.isSaved ?? false;

  @override
  void didUpdateWidget(covariant PropertyCard old) {
    super.didUpdateWidget(old);
    if (old.p.id != widget.p.id || old.p.isSaved != widget.p.isSaved) _saved = widget.p.isSaved ?? false;
  }

  Future<void> _toggleSave() async {
    if (!context.read<AuthState>().loggedIn) {
      context.push('/welcome');
      return;
    }
    final api = context.read<ApiClient>();
    final was = _saved;
    setState(() => _saved = !was);
    try {
      if (was) {
        await api.delete<void>('/saved/${widget.p.id}');
      } else {
        await api.put<void>('/saved/${widget.p.id}');
      }
      widget.onSavedChanged?.call(!was);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _saved = was);
      showToast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.p;
    final tags = [if (p.noBrokerage) 'No brokerage'.tr, ...shortSpecs(p)].take(3).toList();
    return Opacity(
      opacity: widget.dimmed ? 0.55 : 1,
      child: Material(
        color: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: AppColors.line)),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => context.push('/property/${p.id}'),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            SizedBox(
              height: 180,
              child: Stack(fit: StackFit.expand, children: [
                if (p.images.isNotEmpty)
                  CachedNetworkImage(imageUrl: p.images.first.thumbUrl, fit: BoxFit.cover, errorWidget: (_, _, _) => PhotoPlaceholder(seed: p.listingNo))
                else
                  PhotoPlaceholder(seed: p.listingNo),
                if (widget.statusLabel != null)
                  Positioned(left: 12, top: 12, child: Pill(widget.statusLabel!, bg: AppColors.midnight, fg: Colors.white))
                else if (p.sellerVerified)
                  const Positioned(left: 12, top: 12, child: Pill('Verified', bg: Colors.white, fg: AppColors.tealDark, icon: Icons.check_rounded)),
                if (p.distanceKm != null)
                  Positioned(left: 12, bottom: 12, child: Pill.saffron('{km} away'.trf({'km': formatKm(p.distanceKm!)}), icon: Icons.place_outlined)),
                Positioned(
                  right: 12,
                  top: 12,
                  child: CircleIconButton(
                    _saved ? Icons.favorite_rounded : Icons.favorite_border_rounded,
                    tooltip: _saved ? 'Remove from saved' : 'Save',
                    shadow: true,
                    onPressed: _toggleSave,
                  ),
                ),
              ]),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  Expanded(child: Text(p.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(16, weight: FontWeight.w600))),
                  const SizedBox(width: 8),
                  Text(formatPrice(p.price), style: AppText.display(17)),
                  Text(shortSuffix(p.priceUnit), style: AppText.body(12, color: AppColors.grey)),
                ]),
                const SizedBox(height: 4),
                Text('${p.locality}, ${cityName(p.city)}', style: AppText.body(13, color: AppColors.grey)),
                if (tags.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Wrap(spacing: 6, runSpacing: 6, children: [for (final t in tags) Pill(t, size: 12)]),
                ],
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}

/// Compact row card (map peek, enquiries, saved "gone" items).
class PropertyRow extends StatelessWidget {
  final Property p;
  final VoidCallback? onTap;
  final Widget? trailing;
  const PropertyRow({super.key, required this.p, this.onTap, this.trailing});

  @override
  Widget build(BuildContext context) => InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap ?? () => context.push('/property/${p.id}'),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(14),
              child: SizedBox(
                width: 88,
                height: 88,
                child: p.images.isNotEmpty
                    ? CachedNetworkImage(imageUrl: p.images.first.thumbUrl, fit: BoxFit.cover)
                    : PhotoPlaceholder(seed: p.listingNo, iconSize: 32),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                if (p.sellerVerified) const Pill.teal('Verified', size: 11),
                const SizedBox(height: 4),
                Text(p.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body(15, weight: FontWeight.w600)),
                const SizedBox(height: 2),
                Text(
                  '${p.locality}${p.distanceKm != null ? ' · ${formatKm(p.distanceKm!)}' : ''}',
                  style: AppText.body(13, color: AppColors.grey),
                ),
                const SizedBox(height: 4),
                Text.rich(TextSpan(children: [
                  TextSpan(text: formatPrice(p.price), style: AppText.display(17)),
                  TextSpan(text: shortSuffix(p.priceUnit), style: AppText.body(12, color: AppColors.grey)),
                ])),
              ]),
            ),
            ?trailing,
          ]),
        ),
      );
}
