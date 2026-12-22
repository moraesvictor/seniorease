package br.com.seniorease.alarm

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AlarmStore(context: Context) {
  private val prefs = context.createDeviceProtectedStorageContext()
    .getSharedPreferences("medication-alarm", Context.MODE_PRIVATE)

  var label: String
    get() = prefs.getString("label", "") ?: ""
    set(value) { prefs.edit().putString("label", value).commit() }

  var phase: String
    get() = prefs.getString("phase", IDLE) ?: IDLE
    set(value) { prefs.edit().putString("phase", value).commit() }

  var triggerAt: Long
    get() = prefs.getLong("triggerAt", 0)
    set(value) { prefs.edit().putLong("triggerAt", value).commit() }

  var round: Int
    get() = prefs.getInt("round", 0)
    set(value) { prefs.edit().putInt("round", value).commit() }

  val log: List<String>
    get() = (prefs.getString("log", "") ?: "").split("\n").filter { it.isNotBlank() }

  @Synchronized
  fun record(message: String) {
    val time = SimpleDateFormat("dd/MM HH:mm:ss", Locale.ROOT).format(Date())
    val lines = (listOf("$time  $message") + log).take(80)
    prefs.edit().putString("log", lines.joinToString("\n")).commit()
  }

  fun clearLog() {
    prefs.edit().remove("log").commit()
  }

  companion object {
    const val IDLE = "idle"
    const val SCHEDULED = "scheduled"
    const val RINGING = "ringing"
    const val CONFIRMED = "confirmed"
    const val UNANSWERED = "unanswered"
  }
}
