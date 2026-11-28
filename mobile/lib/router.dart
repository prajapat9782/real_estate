import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'screens/home_screen.dart';
import 'screens/login_screen.dart';
import 'screens/profile_screen.dart';
import 'screens/property_detail_screen.dart';
import 'screens/property_form_screen.dart';
import 'screens/saved_screen.dart';
import 'screens/seller_screen.dart';
import 'state/auth_state.dart';

/// Tabs: Home (search) · Saved · My listings · Profile.
/// Saved / seller / profile pages need login; the router sends guests to /login and back.
GoRouter buildRouter(AuthState auth) {
  const needsLogin = ['/saved', '/seller', '/profile'];

  return GoRouter(
    initialLocation: '/',
    refreshListenable: auth,
    redirect: (context, state) {
      final path = state.uri.path;
      if (!auth.loggedIn && needsLogin.any(path.startsWith)) {
        return '/login?next=${Uri.encodeComponent(state.uri.toString())}';
      }
      return null;
    },
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => _Shell(shell: shell),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: '/', builder: (_, _) => const HomeScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/saved', builder: (_, _) => const SavedScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/seller', builder: (_, _) => const SellerScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/profile', builder: (_, _) => const ProfileScreen())]),
        ],
      ),
      GoRoute(
        path: '/login',
        builder: (_, state) => LoginScreen(next: state.uri.queryParameters['next'] ?? '/'),
      ),
      GoRoute(
        path: '/property/:id',
        builder: (_, state) => PropertyDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(path: '/seller/new', builder: (_, _) => const PropertyFormScreen()),
      GoRoute(
        path: '/seller/:id/edit',
        builder: (_, state) => PropertyFormScreen(propertyId: state.pathParameters['id']),
      ),
    ],
  );
}

class _Shell extends StatelessWidget {
  final StatefulNavigationShell shell;
  const _Shell({required this.shell});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: shell,
      bottomNavigationBar: NavigationBar(
        selectedIndex: shell.currentIndex,
        onDestinationSelected: (i) => shell.goBranch(i, initialLocation: i == shell.currentIndex),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.search), label: 'Search'),
          NavigationDestination(icon: Icon(Icons.favorite_border), selectedIcon: Icon(Icons.favorite), label: 'Saved'),
          NavigationDestination(icon: Icon(Icons.home_work_outlined), selectedIcon: Icon(Icons.home_work), label: 'My listings'),
          NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Profile'),
        ],
      ),
    );
  }
}
