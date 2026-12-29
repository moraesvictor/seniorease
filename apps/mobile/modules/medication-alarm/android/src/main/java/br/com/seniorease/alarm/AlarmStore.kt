package br.com.seniorease.alarm

import android.content.Context
import android.content.SharedPreferences

class AlarmStore(context: Context) {
  private val prefs: SharedPreferences = context.createDeviceProtectedStorageContext()
    .getSharedPreferences("medication-alarm", Context.MODE_PRIVATE)

  fun read(): AlarmState {
    val saved = prefs.getString(STATE, null) ?: return AlarmState()
    return try {
      Codec.decode(saved)
    } catch (error: Exception) {
      AlarmState()
    }
  }

  fun write(state: AlarmState) {
    prefs.edit().putString(STATE, Codec.encode(state)).commit()
  }

  private companion object {
    const val STATE = "state"
  }
}
