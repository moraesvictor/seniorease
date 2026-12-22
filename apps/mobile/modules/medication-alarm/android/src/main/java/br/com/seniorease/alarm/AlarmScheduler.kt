package br.com.seniorease.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

object AlarmScheduler {
  const val RING_MS = 60_000L
  const val PAUSE_MS = 60_000L
  const val MAX_ROUNDS = 10
  private const val REQUEST_CODE = 7001

  fun start(context: Context, label: String, triggerAt: Long) {
    AlarmService.stop(context)
    val store = AlarmStore(context)
    store.label = label
    store.round = 1
    arm(context, triggerAt)
    store.record("Alarme marcado")
  }

  fun arm(context: Context, triggerAt: Long) {
    val store = AlarmStore(context)
    val open = PendingIntent.getActivity(
      context,
      REQUEST_CODE,
      context.packageManager.getLaunchIntentForPackage(context.packageName)
        ?: Intent(context, AlarmActivity::class.java),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    manager(context).setAlarmClock(AlarmManager.AlarmClockInfo(triggerAt, open), operation(context))
    store.triggerAt = triggerAt
    store.phase = AlarmStore.SCHEDULED
  }

  fun nextRound(context: Context, reason: String) {
    val store = AlarmStore(context)
    if (store.round >= MAX_ROUNDS) {
      store.phase = AlarmStore.UNANSWERED
      store.record("Sem resposta depois de $MAX_ROUNDS toques")
      return
    }
    store.round += 1
    arm(context, System.currentTimeMillis() + PAUSE_MS)
    store.record("$reason. Toca de novo em 1 minuto")
  }

  fun confirm(context: Context) {
    val store = AlarmStore(context)
    if (store.phase == AlarmStore.CONFIRMED) return
    manager(context).cancel(operation(context))
    store.phase = AlarmStore.CONFIRMED
    store.record("Confirmado: já tomei")
    AlarmService.stop(context)
  }

  fun cancel(context: Context) {
    val store = AlarmStore(context)
    manager(context).cancel(operation(context))
    store.phase = AlarmStore.IDLE
    store.record("Alarme cancelado")
    AlarmService.stop(context)
  }

  private fun operation(context: Context) = PendingIntent.getBroadcast(
    context,
    REQUEST_CODE,
    Intent(context, AlarmReceiver::class.java),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
  )

  private fun manager(context: Context) =
    context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
}
