import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import 'models.dart';
import 'screens/account_screens.dart';
import 'screens/auth_screens.dart';
import 'screens/detail_screen.dart';
import 'screens/search_screens.dart';
import 'screens/seller_screens.dart';
import 'state/auth_state.dart';
import 'state/data.dart';
import 'state/prefs.dart';
import 'theme.dart';
import 'i18n/i18n.dart';

/// Tabs: Search · Saved · My listings · Profile. Guests can browse; account pages send them to /welcome first.
GoRouter buildRouter(AuthState auth, PrefsState prefs) {
  const needsLogin = ['/saved', '/seller', '/profile', '/enquiries', '/notifications'];
  const authPages = ['/welcome', '/login', '/otp'];

  return GoRouter(
    initialLocation: '/',
    refreshListenable: Listenable.merge([auth, prefs]),
    redirect: (context, state) {
      final path = state.uri.path;
      final here = Uri.encodeComponent(state.uri.toString());
      if (!auth.loggedIn) {
        if (needsLogin.any(path.startsWith)) return '/welcome?next=$here';
        if (path == '/' && !prefs.onboarded) return '/welcome';
        return null;
      }
      if (authPages.contains(path)) return '/';
      final needsSignup = auth.user?.name == null && !prefs.signupDone;
      if (needsSignup && path != '/signup') return '/signup?next=$here';
      return null;
    },
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => _Shell(shell: shell),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: '/', builder: (_, _) => const HomeScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/saved', builder: (_, _) => const SavedScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/seller', builder: (_, _) => const MyListingsScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/profile', builder: (_, _) => const ProfileScreen())]),
        ],
      ),
      GoRoute(path: '/welcome', builder: (_, s) => WelcomeScreen(next: s.uri.queryParameters['next'] ?? '/')),
      GoRoute(path: '/login', builder: (_, s) => PhoneScreen(next: s.uri.queryParameters['next'] ?? '/')),
      GoRoute(
        path: '/otp',
        builder: (_, s) => OtpScreen(
          phone: s.uri.queryParameters['phone'] ?? '',
          next: s.uri.queryParameters['next'] ?? '/',
          wait: int.tryParse(s.uri.queryParameters['wait'] ?? '') ?? 60,
          devBypass: s.uri.queryParameters['dev'] == '1',
        ),
      ),
      GoRoute(path: '/signup', builder: (_, s) => SignupScreen(next: s.uri.queryParameters['next'] ?? '/')),
      GoRoute(path: '/results', builder: (_, s) => ResultsScreen(initial: s.extra as SearchFilters?)),
      GoRoute(path: '/map', builder: (_, s) => MapScreen(filters: s.extra as SearchFilters?)),
      GoRoute(path: '/property/:id', builder: (_, s) => DetailScreen(id: s.pathParameters['id']!)),
      GoRoute(path: '/seller/new', builder: (_, s) => AddPropertyFlow(prefill: s.uri.queryParameters)),
      GoRoute(
        path: '/seller/:id/edit',
        builder: (_, s) => AddPropertyFlow(propertyId: s.pathParameters['id'], startStep: int.tryParse(s.uri.queryParameters['step'] ?? '') ?? 0),
      ),
      GoRoute(path: '/enquiries', builder: (_, _) => const EnquiriesScreen()),
      GoRoute(path: '/alerts', builder: (_, _) => const AlertsScreen()),
      GoRoute(path: '/notifications', builder: (_, _) => const NotificationsScreen()),
      GoRoute(path: '/profile/edit', builder: (_, _) => const EditProfileScreen()),
      GoRoute(path: '/coaching', builder: (_, _) => const SetCoachingScreen()),
      GoRoute(path: '/help', builder: (_, _) => const HelpScreen()),
      GoRoute(path: '/legal', builder: (_, _) => const LegalScreen()),
    ],
  );
}

class _Shell extends StatelessWidget {
  final StatefulNavigationShell shell;
  const _Shell({required this.shell});

  @override
  Widget build(BuildContext context) {
    final unread = context.watch<AppData>().unread;
    return Scaffold(
      body: shell,
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(border: Border(top: BorderSide(color: AppColors.line))),
        child: NavigationBarTheme(
          data: NavigationBarThemeData(
            backgroundColor: Colors.white,
            surfaceTintColor: Colors.white,
            indicatorColor: AppColors.tealTint,
            height: 68,
            labelTextStyle: WidgetStateProperty.resolveWith(
              (s) => AppText.body(11, weight: FontWeight.w600, color: s.contains(WidgetState.selected) ? AppColors.teal : AppColors.grey),
            ),
            iconTheme: WidgetStateProperty.resolveWith(
              (s) => IconThemeData(size: 22, color: s.contains(WidgetState.selected) ? AppColors.teal : AppColors.grey),
            ),
          ),
          child: NavigationBar(
            selectedIndex: shell.currentIndex,
            onDestinationSelected: (i) => shell.goBranch(i, initialLocation: i == shell.currentIndex),
            destinations: [
              NavigationDestination(icon: Icon(Icons.search_rounded), label: 'Search'.tr),
              NavigationDestination(icon: Icon(Icons.favorite_border_rounded), selectedIcon: Icon(Icons.favorite_rounded), label: 'Saved'.tr),
              NavigationDestination(icon: Icon(Icons.home_work_outlined), selectedIcon: Icon(Icons.home_work_rounded), label: 'My listings'.tr),
              NavigationDestination(
                icon: Badge(isLabelVisible: unread > 0, backgroundColor: AppColors.saffron, smallSize: 8, child: const Icon(Icons.person_outline_rounded)),
                selectedIcon: const Icon(Icons.person_rounded),
                label: 'Profile'.tr,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
