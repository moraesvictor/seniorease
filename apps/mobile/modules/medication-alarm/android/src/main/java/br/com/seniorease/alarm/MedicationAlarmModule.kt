package br.com.seniorease.alarm

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MedicationAlarmModule : Module(), AlarmCenter.Listener {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  private val connectivity
    get() = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

  private val network = object : ConnectivityManager.NetworkCallback() {
    override fun onAvailable(network: Network) {
      sendEvent(ONLINE)
      if (AlarmCenter.state(context).queue.isNotEmpty()) AlarmCenter.sync(context)
    }
  }

  override fun onAlarmsChanged() = sendEvent(CHANGED)

  override fun onDelivered() = sendEvent(DELIVERED)

  override fun onMedicinesRequested() = sendEvent(MEDICINES)

  override fun definition() = ModuleDefinition {
    Name("MedicationAlarm")

    Events(CHANGED, DELIVERED, ONLINE, MEDICINES)

    OnCreate {
      AlarmCenter.listen(this@MedicationAlarmModule)
      connectivity.registerDefaultNetworkCallback(network)
    }

    OnDestroy {
      AlarmCenter.unlisten(this@MedicationAlarmModule)
      connectivity.unregisterNetworkCallback(network)
    }

    OnActivityEntersForeground {
      AlarmCenter.restore(context)
      if (AlarmCenter.ringing) context.startActivity(AlarmActivity.intent(context))
      if (AlarmCenter.state(context).connected) AlarmCenter.sync(context)
    }

    Function("connect") { apiUrl: String, token: String, personId: String ->
      AlarmCenter.connect(context, Access(apiUrl, token, personId))
    }

    Function("disconnect") {
      AlarmCenter.disconnect(context)
    }

    Function("sync") {
      if (AlarmCenter.state(context).connected) AlarmCenter.sync(context)
    }

    Function("confirm") { medicationId: String, scheduledFor: Double ->
      AlarmCenter.confirm(context, DoseKey(medicationId, scheduledFor.toLong()))
    }

    Function("takeMedicinesRequest") {
      AlarmCenter.takeMedicinesRequest()
    }

    Function("test") { delay: Double ->
      AlarmCenter.test(context, delay.toLong())
    }

    Function("getState") {
      state()
    }

    Function("getReadiness") {
      mapOf("problems" to Readiness.problems(context), "manufacturer" to Build.MANUFACTURER.lowercase())
    }

    Function("openSettings") { screen: String ->
      Readiness.open(context, screen)
    }

    AsyncFunction("prepareWebView") { viewTag: Int, script: String, origin: String ->
      val webView = appContext.findView<View>(viewTag)?.let(::findWebView)
      if (webView == null || !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
        false
      } else {
        WebViewCompat.addDocumentStartJavaScript(webView, script, setOf(origin))
        true
      }
    }.runOnQueue(Queues.MAIN)
  }

  private fun state(): Map<String, Any?> {
    val state = AlarmCenter.state(context)
    return mapOf(
      "connected" to state.connected,
      "personName" to state.personName,
      "syncedAt" to state.syncedAt.toDouble(),
      "waitingToSend" to state.queue.size,
      "doses" to state.doses.filterNot { it.isTest }.map {
        mapOf(
          "medicationId" to it.key.medicationId,
          "scheduledFor" to it.key.scheduledFor.toDouble(),
          "time" to it.time,
          "name" to it.name,
          "instructions" to it.instructions,
          "confirmed" to it.confirmed
        )
      }
    )
  }

  private fun findWebView(view: View): WebView? {
    if (view is WebView) return view
    if (view !is ViewGroup) return null
    return (0 until view.childCount).firstNotNullOfOrNull { findWebView(view.getChildAt(it)) }
  }

  private companion object {
    const val CHANGED = "onChanged"
    const val DELIVERED = "onDelivered"
    const val ONLINE = "onOnline"
    const val MEDICINES = "onMedicinesRequested"
  }
}
