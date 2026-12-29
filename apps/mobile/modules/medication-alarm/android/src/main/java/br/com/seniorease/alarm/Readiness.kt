package br.com.seniorease.alarm

import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings

object Readiness {
  private const val LOWEST_VOLUME = 0.4
  private val STARTUP_SCREENS = listOf(
    ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")
  )

  fun problems(context: Context): List<String> {
    val notifications = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    return listOfNotNull(
      "notifications".takeUnless { Notices.alarmsAllowed(context) },
      "exact".takeUnless { AlarmScheduler.canBeExact(context) },
      "fullScreen".takeUnless { Build.VERSION.SDK_INT < 34 || notifications.canUseFullScreenIntent() },
      "battery".takeUnless { power.isIgnoringBatteryOptimizations(context.packageName) },
      "volume".takeUnless { isLoud(context) && isAudible(notifications) }
    )
  }

  fun open(context: Context, screen: String) {
    val app = Uri.fromParts("package", context.packageName, null)
    val details = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app)
    val notifications = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val targets = when (screen) {
      "exact" -> listOf(Intent("android.settings.REQUEST_SCHEDULE_EXACT_ALARM", app))
      "fullScreen" -> listOf(Intent("android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT", app))
      "notifications" -> listOf(
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
      )
      "battery" -> listOf(
        Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, app),
        Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
      )
      "volume" -> listOf(
        Intent(if (isAudible(notifications)) Settings.ACTION_SOUND_SETTINGS else "android.settings.ZEN_MODE_SETTINGS"),
        Intent(Settings.ACTION_SOUND_SETTINGS)
      )
      "startup" -> STARTUP_SCREENS.map { Intent().setComponent(it) }
      else -> emptyList()
    }
    (targets + details).any { start(context, it) }
  }

  private fun start(context: Context, intent: Intent) = try {
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    true
  } catch (error: ActivityNotFoundException) {
    false
  } catch (error: SecurityException) {
    false
  }

  private fun isLoud(context: Context): Boolean {
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    val volume = audio.getStreamVolume(AudioManager.STREAM_ALARM).toDouble()
    return volume / audio.getStreamMaxVolume(AudioManager.STREAM_ALARM) >= LOWEST_VOLUME
  }

  private fun isAudible(notifications: NotificationManager) =
    notifications.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_NONE
}
