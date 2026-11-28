import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';

import '../dialogs/dialogs.dart';
import '../theme.dart';
import '../widgets/ui.dart';
import '../i18n/i18n.dart';

/// Full-screen map with a fixed centre pin. Move the map, then confirm. Returns the chosen point.
Future<LatLng?> pickOnMap(BuildContext context, {required LatLng initial, String? title}) =>
    Navigator.of(context).push<LatLng>(MaterialPageRoute(fullscreenDialog: true, builder: (_) => _MapPicker(initial: initial, title: title ?? 'Move the map to the exact spot'.tr)));

class _MapPicker extends StatefulWidget {
  final LatLng initial;
  final String title;
  const _MapPicker({required this.initial, required this.title});
  @override
  State<_MapPicker> createState() => _MapPickerState();
}

class _MapPickerState extends State<_MapPicker> {
  final _map = MapController();
  late LatLng _center = widget.initial;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Stack(children: [
          FlutterMap(
            mapController: _map,
            options: MapOptions(
              initialCenter: widget.initial,
              initialZoom: 16,
              onPositionChanged: (pos, _) => _center = pos.center,
            ),
            children: [
              TileLayer(urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', userAgentPackageName: 'in.roomsetu.property_app'),
              SimpleAttributionWidget(source: Text('OpenStreetMap contributors'.tr)),
            ],
          ),
          IgnorePointer(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.only(bottom: 44),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: AppColors.teal,
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 4),
                      boxShadow: [BoxShadow(color: AppColors.teal.withValues(alpha: 0.4), blurRadius: 12, offset: const Offset(0, 4))],
                    ),
                    child: const Icon(Icons.home_outlined, color: Colors.white, size: 20),
                  ),
                  Container(width: 3, height: 14, color: AppColors.teal),
                ]),
              ),
            ),
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(children: [
                CircleIconButton(Icons.close_rounded, tooltip: 'Close'.tr, shadow: true, onPressed: () => Navigator.of(context).pop()),
                const SizedBox(width: 8),
                Expanded(
                  child: Material(
                    color: Colors.white,
                    elevation: 3,
                    borderRadius: BorderRadius.circular(14),
                    child: Padding(padding: const EdgeInsets.all(14), child: Text(widget.title, style: AppText.body(14, weight: FontWeight.w600))),
                  ),
                ),
              ]),
            ),
          ),
          Positioned(
            left: 16,
            right: 16,
            bottom: 24,
            child: SafeArea(
              top: false,
              child: Row(children: [
                CircleIconButton(Icons.my_location_rounded, tooltip: 'My location'.tr, shadow: true, onPressed: () async {
                  final pos = await askLocation(context);
                  if (pos != null) _map.move(LatLng(pos.latitude, pos.longitude), 17);
                }),
                const SizedBox(width: 10),
                Expanded(child: PrimaryButton('Use this location', onPressed: () => Navigator.of(context).pop(_center))),
              ]),
            ),
          ),
        ]),
      );
}
