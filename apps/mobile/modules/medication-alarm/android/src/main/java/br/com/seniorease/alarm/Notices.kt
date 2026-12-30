package br.com.seniorease.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build

object Notices {
  const val RINGING = 7002
  private const val WAITING = 7003
  private const val MISSED = 7004
  private const val STALE = 7005
  private const val DISCONNECTED = 7006
  private const val REFUSED = 7007
  private const val ALARM_CHANNEL = "medication-alarm"
  private const val BACKUP_CHANNEL = "medication-alarm-backup"
  private const val NOTICE_CHANNEL = "medication-notices"
  private const val QUIET_CHANNEL = "medication-waiting"
  private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

  fun ringing(context: Context, doses: List<Dose>) = alarm(context, ALARM_CHANNEL, doses)

  fun updateRinging(context: Context, doses: List<Dose>) = post(context, RINGING, ringing(context, doses))

  fun ringWithoutService(context: Context, state: AlarmState) =
    post(context, WAITING, alarm(context, BACKUP_CHANNEL, state.waiting))

  fun waiting(context: Context, state: AlarmState) {
    val doses = state.waiting
    if (doses.isEmpty()) return cancelWaiting(context)
    val builder = notice(context, Plan.question(doses), names(doses), QUIET_CHANNEL)
      .setContentIntent(openMedicines(context))
      .setOngoing(true)
      .setOnlyAlertOnce(true)
    addAnswers(context, builder, doses)
    post(context, WAITING, builder.build())
  }

  fun missed(context: Context, doses: List<Dose>) = post(
    context,
    MISSED,
    notice(context, "Remédio sem resposta", "${names(doses)}. Toque para abrir e ver.").build()
  )

  fun stale(context: Context) = post(
    context,
    STALE,
    notice(
      context,
      "Alarmes sem atualizar",
      "Faz mais de 2 dias que este celular não consegue atualizar os horários. Ligue a internet e abra o SeniorEase."
    ).build()
  )

  fun disconnected(context: Context) = post(
    context,
    DISCONNECTED,
    notice(
      context,
      "Os alarmes pararam",
      "Sua família desconectou este celular. Para os alarmes voltarem, abra o SeniorEase e conecte de novo."
    ).build()
  )

  fun refused(context: Context, entry: Confirmation) = post(
    context,
    REFUSED,
    notice(
      context,
      "Avise sua família",
      "Não deu para registrar que você tomou ${entry.name}, das ${entry.time}."
    ).build()
  )

  fun cancelWaiting(context: Context) = manager(context).cancel(WAITING)

  fun cancelStale(context: Context) = manager(context).cancel(STALE)

  fun cancelDisconnected(context: Context) = manager(context).cancel(DISCONNECTED)

  fun cancelAll(context: Context) = manager(context).cancelAll()

  private fun alarm(context: Context, channel: String, doses: List<Dose>): Notification {
    val screen = openAlarm(context)
    val builder = base(context, channel, title(doses), names(doses))
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setContentIntent(screen)
      .setFullScreenIntent(screen, true)
    if (Build.VERSION.SDK_INT >= 31) builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
    if (Plan.asksAgain(doses)) addAnswers(context, builder, doses)
    else builder.addAction(action("Meus remédios", openMedicines(context)))
    return builder.build()
  }

  private fun title(doses: List<Dose>): String {
    if (Plan.asksAgain(doses)) return Plan.question(doses)
    val time = doses.map { it.time }.distinct().singleOrNull()
    return if (time == null || doses.any { it.isTest }) "Hora do remédio" else "Hora do remédio, $time"
  }

  private fun names(doses: List<Dose>): String {
    val isSameTime = doses.map { it.time }.distinct().size == 1
    return doses.joinToString("\n") { if (isSameTime) it.name else "${it.time} ${it.name}" }
  }

  private fun addAnswers(context: Context, builder: Notification.Builder, doses: List<Dose>) {
    val dose = doses.singleOrNull()
    if (dose == null) {
      builder.addAction(action("Meus remédios", openMedicines(context)))
    } else {
      builder.addAction(action("Sim, já tomei", broadcast(context, AlarmReceiver.confirmation(context, dose.key))))
    }
    val snooze = Intent(context, AlarmReceiver::class.java).setAction(AlarmReceiver.SNOOZE)
    builder.addAction(action("Ainda não", broadcast(context, snooze)))
  }

  private fun notice(
    context: Context,
    title: String,
    text: String,
    channel: String = NOTICE_CHANNEL
  ): Notification.Builder {
    val hidden = base(context, channel, "SeniorEase", "Há um aviso para você").build()
    return base(context, channel, title, text)
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .setPublicVersion(hidden)
      .setContentIntent(AlarmScheduler.openApp(context))
      .setAutoCancel(true)
  }

  private fun base(context: Context, channel: String, title: String, text: String): Notification.Builder {
    createChannels(context)
    return Notification.Builder(context, channel)
      .setSmallIcon(R.drawable.ic_alarm_pill)
      .setColor(Color.parseColor("#135A5B"))
      .setContentTitle(title)
      .setContentText(text.replace("\n", ", "))
      .setStyle(Notification.BigTextStyle().bigText(text))
  }

  private fun createChannels(context: Context) {
    val alarm = NotificationChannel(ALARM_CHANNEL, "Hora do remédio", NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(null, null)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val backup = NotificationChannel(BACKUP_CHANNEL, "Alarme reserva", NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(
        Uri.parse("android.resource://${context.packageName}/${R.raw.medication_alarm}"),
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()
      )
      enableVibration(true)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val notices = NotificationChannel(NOTICE_CHANNEL, "Avisos", NotificationManager.IMPORTANCE_DEFAULT)
    val quiet = NotificationChannel(QUIET_CHANNEL, "Remédio esperando resposta", NotificationManager.IMPORTANCE_LOW)
    manager(context).createNotificationChannels(listOf(alarm, backup, notices, quiet))
  }

  fun alarmsAllowed(context: Context): Boolean {
    createChannels(context)
    val channel = manager(context).getNotificationChannel(ALARM_CHANNEL)
    return manager(context).areNotificationsEnabled() &&
      channel.importance >= NotificationManager.IMPORTANCE_HIGH
  }

  private fun action(label: String, intent: PendingIntent) = Notification.Action.Builder(null, label, intent).build()

  private fun openAlarm(context: Context) = PendingIntent.getActivity(context, 1, AlarmActivity.intent(context), FLAGS)

  private fun openMedicines(context: Context) =
    PendingIntent.getActivity(context, 3, AlarmActivity.medicinesIntent(context), FLAGS)

  private fun broadcast(context: Context, intent: Intent) = PendingIntent.getBroadcast(context, 2, intent, FLAGS)

  private fun post(context: Context, id: Int, notification: Notification) = manager(context).notify(id, notification)

  private fun manager(context: Context) =
    context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
}
