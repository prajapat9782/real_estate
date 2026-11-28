import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../api/api_client.dart';
import '../config.dart';
import '../models.dart';
import '../widgets/property_card.dart';
import 'filters_sheet.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _scroll = ScrollController();
  final _search = TextEditingController();
  SearchFilters _filters = SearchFilters();
  List<City> _cities = [];
  final List<Property> _items = [];
  int _page = 1;
  int _total = 0;
  bool _loading = false;
  bool _hasMore = true;
  String? _error;

  ApiClient get _api => context.read<ApiClient>();

  @override
  void initState() {
    super.initState();
    _loadCities();
    _reload();
    _scroll.addListener(() {
      if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 400) _loadMore();
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    _search.dispose();
    super.dispose();
  }

  Future<void> _loadCities() async {
    try {
      final list = await _api.get<List<dynamic>>('/meta/cities');
      if (mounted) setState(() => _cities = list.map((e) => City.fromJson(e as Map<String, dynamic>)).toList());
    } catch (_) {}
  }

  Future<void> _reload() async {
    _items.clear();
    _page = 1;
    _hasMore = true;
    await _loadMore();
  }

  Future<void> _loadMore() async {
    if (_loading || !_hasMore) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = Paginated.fromJson(
        await _api.get<Map<String, dynamic>>('/properties', query: _filters.toQuery(_page)),
        Property.fromJson,
      );
      setState(() {
        _items.addAll(res.items);
        _total = res.total;
        _hasMore = res.page < res.totalPages;
        _page++;
      });
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _apply(SearchFilters f) {
    setState(() => _filters = f);
    _reload();
  }

  Future<void> _openFilters() async {
    final result = await showModalBottomSheet<SearchFilters>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => FiltersSheet(initial: _filters.copy(), cities: _cities),
    );
    if (result != null) _apply(result);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text(AppConfig.appName),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(112),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
            child: Column(
              children: [
                SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(value: 'rent', label: Text('Rent')),
                    ButtonSegment(value: 'sale', label: Text('Buy')),
                  ],
                  selected: {_filters.listingType},
                  onSelectionChanged: (s) => _apply(_filters.copy()..listingType = s.first),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _search,
                        textInputAction: TextInputAction.search,
                        decoration: const InputDecoration(hintText: 'Locality, landmark, coaching…', prefixIcon: Icon(Icons.search)),
                        onSubmitted: (v) => _apply(_filters.copy()..q = v.trim()),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Badge(
                      isLabelVisible: _filters.activeCount > 0,
                      label: Text('${_filters.activeCount}'),
                      child: IconButton.filledTonal(onPressed: _openFilters, icon: const Icon(Icons.tune)),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: _reload,
        child: CustomScrollView(
          controller: _scroll,
          slivers: [
            SliverToBoxAdapter(
              child: SizedBox(
                height: 48,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  children: [
                    ChoiceChip(
                      label: const Text('All cities'),
                      selected: _filters.city == null,
                      onSelected: (_) => _apply(_filters.copy()
                        ..city = null
                        ..locality = null),
                    ),
                    for (final c in _cities) ...[
                      const SizedBox(width: 6),
                      ChoiceChip(
                        label: Text(c.name),
                        selected: _filters.city == c.slug,
                        onSelected: (_) => _apply(_filters.copy()
                          ..city = c.slug
                          ..locality = null),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                child: Text('$_total properties', style: Theme.of(context).textTheme.bodySmall),
              ),
            ),
            if (_items.isEmpty && !_loading)
              SliverFillRemaining(
                hasScrollBody: false,
                child: _error != null
                    ? StateView(message: _error!, icon: Icons.wifi_off, onRetry: _reload)
                    : const StateView(message: 'No properties match. Try another locality or a bigger budget.', icon: Icons.search_off),
              ),
            SliverList.builder(
              itemCount: _items.length,
              itemBuilder: (_, i) => PropertyCard(p: _items[i]),
            ),
            if (_loading)
              const SliverToBoxAdapter(child: Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()))),
          ],
        ),
      ),
    );
  }
}
