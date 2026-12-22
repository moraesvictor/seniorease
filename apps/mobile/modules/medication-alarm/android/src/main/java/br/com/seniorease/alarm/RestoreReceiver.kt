package br.com.seniorease.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class RestoreReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val allowed = setOf(
      Intent.ACTION_LOCKED_BOOT_COMPLETED,
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED
    )
    if (intent.action !in allowed || AlarmService.running) return
    val store = AlarmStore(context)
    if (store.phase != AlarmStore.SCHEDULED && store.phase != AlarmStore.RINGING) return
    val soon = System.currentTimeMillis() + 3_000
    AlarmScheduler.arm(context, maxOf(store.triggerAt, soon))
    store.record("Alarme recuperado depois de reiniciar ou atualizar")
  }
}
