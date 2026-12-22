package br.com.seniorease.alarm

import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MedicationAlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("MedicationAlarm")

    Function("schedule") { label: String, triggerAt: Double ->
      AlarmScheduler.start(context, label, triggerAt.toLong())
    }

    Function("cancel") {
      AlarmScheduler.cancel(context)
    }

    Function("confirm") {
      AlarmScheduler.confirm(context)
    }

    Function("clearLog") {
      AlarmStore(context).clearLog()
    }

    Function("getStatus") {
      status()
    }

    Function("openSettings") { screen: String ->
      openSettings(screen)
    }
  }

  private fun status(): Map<String, Any> {
    val store = AlarmStore(context)
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val notifications = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    return mapOf(
      "phase" to store.phase,
      "triggerAt" to store.triggerAt.toDouble(),
      "round" to store.round,
      "canScheduleExact" to (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()),
      "canUseFullScreen" to (Build.VERSION.SDK_INT < 34 || notifications.canUseFullScreenIntent()),
      "notificationsEnabled" to notifications.areNotificationsEnabled(),
      "batteryUnrestricted" to power.isIgnoringBatteryOptimizations(context.packageName),
      "alarmVolume" to audio.getStreamVolume(AudioManager.STREAM_ALARM),
      "alarmVolumeMax" to audio.getStreamMaxVolume(AudioManager.STREAM_ALARM),
      "device" to "${Build.MANUFACTURER} ${Build.MODEL}, Android ${Build.VERSION.RELEASE}",
      "log" to store.log
    )
  }

  private fun openSettings(screen: String) {
    val app = Uri.parse("package:${context.packageName}")
    val intent = when {
      screen == "exact" && Build.VERSION.SDK_INT >= 31 ->
        Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, app)
      screen == "fullScreen" && Build.VERSION.SDK_INT >= 34 ->
        Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, app)
      screen == "notifications" ->
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
          .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
      screen == "battery" -> Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
      screen == "sound" -> Intent(Settings.ACTION_SOUND_SETTINGS)
      else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app)
    }
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
}
