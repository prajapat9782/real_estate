import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import 'api/api_client.dart';
import 'config.dart';
import 'i18n/i18n.dart';
import 'router.dart';
import 'services/push_service.dart';
import 'state/auth_state.dart';
import 'state/data.dart';
import 'state/prefs.dart';
import 'theme.dart';

/// Lets push messages show a bar from outside any screen.
final messengerKey = GlobalKey<ScaffoldMessengerState>();

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  final api = ApiClient(TokenStore());
  await I18n.load();
  final prefs = PrefsState();
  await prefs.load();
  final data = AppData(api);
  final push = PushService();
  await push.init();
  final auth = AuthState(api, push);
  await auth.init();
  // Cities and support contact are needed on most screens; load them in the background.
  data.load();
  if (auth.loggedIn) data.refreshUnread();

  final router = buildRouter(auth, prefs);
  // Tabs (/seller, /saved…) are switched to; other screens open on top
  void open(String route) => const ['/', '/saved', '/seller', '/profile'].contains(route) ? router.go(route) : router.push(route);
  push.onOpenRoute = (route) {
    data.refreshUnread();
    open(route);
  };
  push.onForegroundMessage = (title, body, route) {
    data.refreshUnread();
    messengerKey.currentState
      ?..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        content: Text(body.isEmpty ? title : '$title\n$body', maxLines: 3, overflow: TextOverflow.ellipsis),
        duration: const Duration(seconds: 6),
        action: route == null ? null : SnackBarAction(label: 'Open'.tr, onPressed: () => open(route)),
      ));
  };

  runApp(
    MultiProvider(
      providers: [
        Provider<ApiClient>.value(value: api),
        ChangeNotifierProvider<AuthState>.value(value: auth),
        ChangeNotifierProvider<PrefsState>.value(value: prefs),
        ChangeNotifierProvider<AppData>.value(value: data),
      ],
      child: PropertyApp(router: router),
    ),
  );
}

class PropertyApp extends StatelessWidget {
  final RouterConfig<Object> router;
  const PropertyApp({super.key, required this.router});

  @override
  Widget build(BuildContext context) => MaterialApp.router(
        scaffoldMessengerKey: messengerKey,
        title: AppConfig.appName,
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        routerConfig: router,
      );
}
