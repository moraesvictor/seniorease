package br.com.seniorease.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == CONFIRM) {
      AlarmScheduler.confirm(context)
      return
    }
    val store = AlarmStore(context)
    if (store.phase != AlarmStore.SCHEDULED) return
    val delay = System.currentTimeMillis() - store.triggerAt
    store.phase = AlarmStore.RINGING
    store.record("Disparou com atraso de $delay ms (toque ${store.round})")
    try {
      AlarmService.start(context)
    } catch (error: Exception) {
      store.record("Falha ao tocar: ${error.javaClass.simpleName}")
      AlarmScheduler.nextRound(context, "Não conseguiu tocar")
    }
  }

  companion object {
    const val CONFIRM = "br.com.seniorease.alarm.CONFIRM"
  }
}
