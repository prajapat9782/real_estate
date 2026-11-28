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
  push.onOpenRoute = (route) {
    data.refreshUnread();
    router.go(route);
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
        title: AppConfig.appName,
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        routerConfig: router,
      );
}
