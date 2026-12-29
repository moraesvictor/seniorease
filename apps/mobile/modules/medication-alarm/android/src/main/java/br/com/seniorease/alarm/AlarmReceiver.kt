package br.com.seniorease.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import kotlin.concurrent.thread

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      RING -> ring(context)
      CHECK -> check(context)
      STALE -> AlarmCenter.warnIfStale(context)
      CONFIRM -> keyOf(intent)?.let { AlarmCenter.confirm(context, it) }
      SNOOZE -> AlarmCenter.snooze(context, AlarmCenter.state(context).waiting.map { it.key }.toSet())
    }
  }

  private fun ring(context: Context) {
    (context.getSystemService(Context.POWER_SERVICE) as PowerManager)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "seniorease:start")
      .acquire(10_000)
    if (!AlarmCenter.fire(context)) return
    try {
      AlarmService.start(context)
    } catch (error: Exception) {
      Notices.ringWithoutService(context, AlarmCenter.state(context))
    }
  }

  private fun check(context: Context) {
    val app = context.applicationContext
    val pending = goAsync()
    thread {
      try {
        AlarmCenter.restore(app)
        if (SyncEngine.run(app, CHECK_TIMEOUT) == SyncEngine.Outcome.RETRY) SyncWork.retry(app)
      } finally {
        pending.finish()
      }
    }
  }

  companion object {
    const val RING = "br.com.seniorease.alarm.RING"
    const val CHECK = "br.com.seniorease.alarm.CHECK"
    const val STALE = "br.com.seniorease.alarm.STALE"
    const val CONFIRM = "br.com.seniorease.alarm.CONFIRM"
    const val SNOOZE = "br.com.seniorease.alarm.SNOOZE"
    private const val CHECK_TIMEOUT = 3_500
    private const val MEDICATION = "medicationId"
    private const val SCHEDULED_FOR = "scheduledFor"

    fun confirmation(context: Context, key: DoseKey): Intent = Intent(context, AlarmReceiver::class.java)
      .setAction(CONFIRM)
      .setData(Uri.fromParts("dose", key.medicationId, key.scheduledFor.toString()))
      .putExtra(MEDICATION, key.medicationId)
      .putExtra(SCHEDULED_FOR, key.scheduledFor)

    private fun keyOf(intent: Intent) =
      intent.getStringExtra(MEDICATION)?.let { DoseKey(it, intent.getLongExtra(SCHEDULED_FOR, 0)) }
  }
}
