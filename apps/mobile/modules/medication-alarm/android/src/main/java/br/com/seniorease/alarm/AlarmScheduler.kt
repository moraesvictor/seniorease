package br.com.seniorease.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build

object AlarmScheduler {
  fun arm(context: Context, state: AlarmState, now: Long): List<Long> {
    val times = Plan.alarmTimes(state.doses, now)
    (state.armed - times.toSet()).forEach { cancel(context, ring(context, it)) }
    times.forEach { armRing(context, it) }
    armQuietly(context, AlarmReceiver.CHECK, Plan.nextCheck(state.doses, now))
    armQuietly(context, AlarmReceiver.STALE, Plan.nextStaleWarning(state, now))
    return times
  }

  fun canBeExact(context: Context) = Build.VERSION.SDK_INT < 31 || manager(context).canScheduleExactAlarms()

  private fun armRing(context: Context, time: Long) {
    val operation = ring(context, time)
    try {
      manager(context).setAlarmClock(AlarmManager.AlarmClockInfo(time, openApp(context)), operation)
    } catch (error: SecurityException) {
      manager(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, operation)
    }
  }

  private fun armQuietly(context: Context, action: String, time: Long?) {
    val operation = operation(context, Intent(context, AlarmReceiver::class.java).setAction(action))
    if (time == null) return cancel(context, operation)
    if (action == AlarmReceiver.CHECK && canBeExact(context)) {
      manager(context).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, operation)
    } else {
      manager(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, operation)
    }
  }

  private fun cancel(context: Context, operation: PendingIntent) {
    manager(context).cancel(operation)
    operation.cancel()
  }

  private fun ring(context: Context, time: Long) = operation(
    context,
    Intent(context, AlarmReceiver::class.java).setAction(AlarmReceiver.RING).setData(Uri.parse("alarm:$time"))
  )

  private fun operation(context: Context, intent: Intent) = PendingIntent.getBroadcast(
    context,
    0,
    intent.addFlags(Intent.FLAG_RECEIVER_FOREGROUND),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
  )

  fun openApp(context: Context): PendingIntent = PendingIntent.getActivity(
    context,
    0,
    context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: Intent(context, AlarmActivity::class.java),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
  )

  private fun manager(context: Context) = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
}
