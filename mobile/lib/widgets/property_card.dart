import 'package:cached_network_image/cached_network_image.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../models.dart';
import '../utils/format.dart';

class PropertyCard extends StatelessWidget {
  final Property p;
  final Widget? trailing;
  const PropertyCard({super.key, required this.p, this.trailing});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      clipBehavior: Clip.antiAlias,
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      child: InkWell(
        onTap: () => context.push('/property/${p.id}'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AspectRatio(
              aspectRatio: 16 / 9,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  if (p.images.isNotEmpty)
                    CachedNetworkImage(imageUrl: p.images.first.thumbUrl, fit: BoxFit.cover)
                  else
                    Container(color: Colors.grey.shade200, child: const Icon(Icons.image_not_supported_outlined)),
                  Positioned(
                    left: 8,
                    top: 8,
                    child: _Badge('${categoryLabel[p.category]} · ${p.listingType == 'rent' ? 'Rent' : 'Sale'}', Colors.white),
                  ),
                  if (trailing != null) Positioned(right: 4, top: 4, child: trailing!),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(p.title, style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600), maxLines: 2, overflow: TextOverflow.ellipsis),
                  const SizedBox(height: 2),
                  Text(
                    '${p.locality}, ${cityName(p.city)}${p.distanceKm != null ? ' · ${p.distanceKm} km away' : ''}',
                    style: theme.textTheme.bodySmall?.copyWith(color: Colors.grey.shade700),
                  ),
                  const SizedBox(height: 8),
                  Wrap(spacing: 6, runSpacing: 4, children: shortSpecs(p).map((s) => _Badge(s, Colors.grey.shade100)).toList()),
                  const SizedBox(height: 8),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(formatPrice(p.price), style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold)),
                      Text(priceSuffix(p.priceUnit), style: theme.textTheme.bodySmall),
                      const Spacer(),
                      if (p.noBrokerage) _Badge('No brokerage', Colors.green.shade50, fg: Colors.green.shade800),
                      if (p.sellerVerified) ...[
                        const SizedBox(width: 4),
                        _Badge('✓ Verified', Colors.blue.shade50, fg: Colors.blue.shade800),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Badge extends StatelessWidget {
  final String text;
  final Color bg;
  final Color? fg;
  const _Badge(this.text, this.bg, {this.fg});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(12)),
        child: Text(text, style: TextStyle(fontSize: 12, color: fg ?? Colors.black87)),
      );
}

/// Simple loading / error / empty states.
class StateView extends StatelessWidget {
  final String message;
  final IconData icon;
  final VoidCallback? onRetry;
  const StateView({super.key, required this.message, this.icon = Icons.info_outline, this.onRetry});

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 40, color: Colors.grey),
              const SizedBox(height: 12),
              Text(message, textAlign: TextAlign.center),
              if (onRetry != null) ...[
                const SizedBox(height: 12),
                OutlinedButton(onPressed: onRetry, child: const Text('Try again')),
              ],
            ],
          ),
        ),
      );
}
