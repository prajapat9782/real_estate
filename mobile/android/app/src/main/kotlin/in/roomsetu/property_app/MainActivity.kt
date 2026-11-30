package `in`.roomsetu.property_app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterActivity

class MainActivity : FlutterActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Android 8+: notifications need a channel. The backend sends to "roomsetu_updates".
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                "roomsetu_updates",
                "Updates",
                NotificationManager.IMPORTANCE_HIGH,
            ).apply { description = "Listing approved, places you asked about, demand in your area" }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }
}
