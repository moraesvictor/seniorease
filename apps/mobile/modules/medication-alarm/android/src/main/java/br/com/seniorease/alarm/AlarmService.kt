package br.com.seniorease.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.media.ToneGenerator
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator

class AlarmService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var tone: ToneGenerator? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private val timeout = Runnable {
    AlarmScheduler.nextRound(this, "Ninguém respondeu")
    stopSelf()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    running = true
    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(NOTIFICATION_ID, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
    } else {
      startForeground(NOTIFICATION_ID, notification())
    }
    if (AlarmStore(this).phase != AlarmStore.RINGING) {
      stopSelf()
      return START_NOT_STICKY
    }
    release()
    val power = getSystemService(Context.POWER_SERVICE) as PowerManager
    wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "seniorease:alarm")
      .apply { acquire(AlarmScheduler.RING_MS + 5_000) }
    ring()
    handler.postDelayed(timeout, AlarmScheduler.RING_MS)
    return START_STICKY
  }

  override fun onDestroy() {
    release()
    running = false
    super.onDestroy()
  }

  private fun ring() {
    val attributes = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_ALARM)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val sources = listOf(RingtoneManager.TYPE_ALARM, RingtoneManager.TYPE_RINGTONE)
      .mapNotNull { RingtoneManager.getDefaultUri(it) }
    for (source in sources) {
      val candidate = MediaPlayer()
      try {
        candidate.setAudioAttributes(attributes)
        candidate.setDataSource(this, source)
        candidate.isLooping = true
        candidate.prepare()
        candidate.start()
        player = candidate
        break
      } catch (error: Exception) {
        candidate.release()
      }
    }
    if (player == null) {
      try {
        tone = ToneGenerator(AudioManager.STREAM_ALARM, ToneGenerator.MAX_VOLUME)
          .apply { startTone(ToneGenerator.TONE_SUP_RINGTONE) }
      } catch (error: RuntimeException) {
        AlarmStore(this).record("Sem som neste aparelho")
      }
    }
    AlarmStore(this).record(
      when {
        player != null -> "Som do alarme tocando"
        tone != null -> "Som reserva tocando"
        else -> "Só vibração"
      }
    )
    vibrator().vibrate(VibrationEffect.createWaveform(longArrayOf(0, 800, 600), 0), attributes)
  }

  private fun release() {
    handler.removeCallbacks(timeout)
    player?.release()
    player = null
    tone?.release()
    tone = null
    vibrator().cancel()
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
  }

  @Suppress("DEPRECATION")
  private fun vibrator() = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator

  private fun notification(): Notification {
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val channel = NotificationChannel(CHANNEL, "Hora do remédio", NotificationManager.IMPORTANCE_HIGH)
    channel.setSound(null, null)
    channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    manager.createNotificationChannel(channel)
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val screen = PendingIntent.getActivity(
      this, 1, Intent(this, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags
    )
    val confirm = PendingIntent.getBroadcast(
      this, 2, Intent(this, AlarmReceiver::class.java).setAction(AlarmReceiver.CONFIRM), flags
    )
    return Notification.Builder(this, CHANNEL)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle("Hora do remédio")
      .setContentText(AlarmStore(this).label)
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setContentIntent(screen)
      .setFullScreenIntent(screen, true)
      .addAction(Notification.Action.Builder(null, "Já tomei", confirm).build())
      .build()
  }

  companion object {
    private const val CHANNEL = "medication-alarm"
    private const val NOTIFICATION_ID = 7002

    @Volatile
    var running = false
      private set

    fun start(context: Context) {
      context.startForegroundService(Intent(context, AlarmService::class.java))
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, AlarmService::class.java))
    }
  }
}
