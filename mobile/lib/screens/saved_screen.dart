import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../models.dart';
import '../widgets/property_card.dart';

class SavedScreen extends StatefulWidget {
  const SavedScreen({super.key});

  @override
  State<SavedScreen> createState() => _SavedScreenState();
}

class _SavedScreenState extends State<SavedScreen> {
  List<({Property property, bool available})>? _items;
  String? _error;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await _api.get<Map<String, dynamic>>('/saved', query: {'limit': 50});
      setState(() {
        _items = (res['items'] as List)
            .map((e) => (
                  property: Property.fromJson(e['property'] as Map<String, dynamic>),
                  available: e['available'] as bool,
                ))
            .toList();
        _error = null;
      });
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    }
  }

  Future<void> _remove(String id) async {
    await _api.delete<void>('/saved/$id');
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    return Scaffold(
      appBar: AppBar(title: const Text('Saved')),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _error != null
            ? ListView(children: [StateView(message: _error!, onRetry: _load)])
            : items == null
                ? const Center(child: CircularProgressIndicator())
                : items.isEmpty
                    ? ListView(children: const [StateView(message: 'Nothing saved yet. Tap ♡ on any property to save it.', icon: Icons.favorite_border)])
                    : ListView.builder(
                        itemCount: items.length,
                        itemBuilder: (_, i) {
                          final it = items[i];
                          return Opacity(
                            opacity: it.available ? 1 : 0.5,
                            child: PropertyCard(
                              p: it.property,
                              trailing: IconButton.filledTonal(
                                tooltip: 'Remove',
                                onPressed: () => _remove(it.property.id),
                                icon: const Icon(Icons.favorite, color: Colors.red),
                              ),
                            ),
                          );
                        },
                      ),
      ),
    );
  }
}
