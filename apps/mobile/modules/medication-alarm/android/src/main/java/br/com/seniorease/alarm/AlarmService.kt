package br.com.seniorease.alarm

import android.app.ActivityManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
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
  private var focus: AudioFocusRequest? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private val timeout = Runnable {
    release()
    AlarmCenter.roundEnded(this)
    stopSelf()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val isAppOpen = isAppOpen()
    val state = AlarmCenter.state(this)
    val notification = Notices.ringing(this, state.waiting)
    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(Notices.RINGING, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
    } else {
      startForeground(Notices.RINGING, notification)
    }
    running = true
    if (!AlarmCenter.ringing || state.waiting.isEmpty()) {
      stopSelf()
      return START_NOT_STICKY
    }
    Notices.cancelWaiting(this)
    release()
    wakeLock = (getSystemService(Context.POWER_SERVICE) as PowerManager)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "seniorease:ring")
      .apply { acquire(RING_MS + 5_000) }
    vibrate()
    play()
    handler.postDelayed(timeout, RING_MS)
    if (isAppOpen) startActivity(AlarmActivity.intent(this))
    AlarmCenter.sync(this)
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    release()
    running = false
    super.onDestroy()
  }

  private fun play() {
    val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
    if (audio.mode == AudioManager.MODE_IN_CALL || audio.mode == AudioManager.MODE_IN_COMMUNICATION) return
    focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(ATTRIBUTES).build()
      .also(audio::requestAudioFocus)
    player = try {
      MediaPlayer.create(this, R.raw.medication_alarm, ATTRIBUTES, audio.generateAudioSessionId())?.apply {
        isLooping = true
        setOnErrorListener { _, _, _ ->
          playTone()
          true
        }
        start()
      }
    } catch (error: RuntimeException) {
      null
    }
    if (player == null) playTone()
  }

  private fun playTone() {
    if (tone != null) return
    tone = try {
      ToneGenerator(AudioManager.STREAM_ALARM, ToneGenerator.MAX_VOLUME)
        .apply { startTone(ToneGenerator.TONE_SUP_RINGTONE) }
    } catch (error: RuntimeException) {
      null
    }
  }

  private fun vibrate() =
    vibrator().vibrate(VibrationEffect.createWaveform(longArrayOf(0, 800, 600), 0), ATTRIBUTES)

  private fun release() {
    handler.removeCallbacks(timeout)
    player?.release()
    player = null
    tone?.release()
    tone = null
    focus?.let { (getSystemService(Context.AUDIO_SERVICE) as AudioManager).abandonAudioFocusRequest(it) }
    focus = null
    vibrator().cancel()
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
  }

  @Suppress("DEPRECATION")
  private fun vibrator() = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator

  private fun isAppOpen(): Boolean {
    val process = ActivityManager.RunningAppProcessInfo().also(ActivityManager::getMyMemoryState)
    return process.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }

  companion object {
    private val ATTRIBUTES: AudioAttributes = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_ALARM)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()

    @Volatile
    private var running = false

    fun start(context: Context) {
      context.startForegroundService(Intent(context, AlarmService::class.java))
    }

    fun refresh(context: Context, state: AlarmState) {
      if (running) Notices.updateRinging(context, state.waiting)
    }

    fun stop(context: Context) {
      if (running) context.stopService(Intent(context, AlarmService::class.java))
    }
  }
}
