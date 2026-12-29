package br.com.seniorease.alarm

import android.content.Context
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit
import java.util.concurrent.locks.ReentrantLock
import org.json.JSONException
import org.json.JSONObject

data class Reply(val status: Int, val body: String, val serverTime: Long) {
  val accepted get() = status in 200..299 && (body.isEmpty() || json() != null)
  val refused get() = status in setOf(400, 403, 404, 409, 422) && json()?.has("statusCode") == true

  private fun json() = try {
    JSONObject(body)
  } catch (error: JSONException) {
    null
  }
}

class CareApi(private val access: Access, private val timeout: Int) {
  fun alarms() = call("GET", "alarms?days=14")

  fun confirm(key: DoseKey, takenAt: Long) = call("POST", "doses/confirm", Codec.doseBody(key, takenAt))

  fun snooze(key: DoseKey) = call("POST", "doses/snooze", Codec.doseBody(key))

  private fun call(method: String, path: String, body: String? = null): Reply {
    val connection = URL("${access.apiUrl}/care/people/${access.personId}/$path").openConnection() as HttpURLConnection
    try {
      connection.requestMethod = method
      connection.connectTimeout = minOf(timeout, 20_000)
      connection.readTimeout = timeout
      connection.instanceFollowRedirects = false
      connection.useCaches = false
      connection.setRequestProperty("Authorization", "Bearer ${access.token}")
      connection.setRequestProperty("Accept", "application/json")
      if (body != null) {
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.outputStream.use { it.write(body.toByteArray()) }
      }
      val status = connection.responseCode
      val stream = if (status < 400) connection.inputStream else connection.errorStream
      val text = stream?.bufferedReader()?.use { it.readText() } ?: ""
      return Reply(status, text, connection.date)
    } finally {
      connection.disconnect()
    }
  }
}

object SyncEngine {
  enum class Outcome { DONE, RETRY, STOPPED }

  const val WAKE_TIMEOUT = 75_000
  private const val LAST_DELIVERY_TIMEOUT = 20_000
  private const val SNOOZE_REPORT_LIMIT = 90_000L
  private val network = ReentrantLock()

  fun run(context: Context, timeout: Int = WAKE_TIMEOUT): Outcome {
    if (!network.tryLock(timeout * 2L, TimeUnit.MILLISECONDS)) return Outcome.RETRY
    try {
      val access = Vault.read(context) ?: return Outcome.STOPPED
      val api = CareApi(access, timeout)
      return deliver(context, access, api) ?: refresh(context, access, api)
    } catch (error: Exception) {
      return Outcome.RETRY
    } finally {
      network.unlock()
    }
  }

  fun reportSnooze(context: Context, keys: List<DoseKey>) {
    val asked = System.currentTimeMillis()
    if (keys.isEmpty() || !network.tryLock(SNOOZE_REPORT_LIMIT, TimeUnit.MILLISECONDS)) return
    try {
      val access = Vault.read(context) ?: return
      val api = CareApi(access, WAKE_TIMEOUT)
      val replies = keys
        .takeWhile { System.currentTimeMillis() - asked < SNOOZE_REPORT_LIMIT }
        .map { api.snooze(it) }
      if (replies.any { it.status == 401 }) AlarmCenter.disconnectedByFamily(context, access.token)
      else if (replies.any { it.accepted }) AlarmCenter.delivered()
    } catch (error: IOException) {
      return
    } finally {
      network.unlock()
    }
  }

  fun lastDelivery(access: Access, queue: List<Confirmation>) {
    val api = CareApi(access, LAST_DELIVERY_TIMEOUT)
    try {
      queue.forEach { api.confirm(it.key, it.takenAt) }
    } catch (error: IOException) {
      return
    }
  }

  private fun deliver(context: Context, access: Access, api: CareApi): Outcome? {
    var delivered = false
    try {
      for (entry in AlarmCenter.state(context).queue) {
        val reply = send(api, entry)
        when {
          reply.status == 401 -> return stop(context, access)
          reply.accepted -> delivered = true
          reply.refused -> AlarmCenter.refused(context, entry)
          else -> return Outcome.RETRY
        }
        AlarmCenter.removeFromQueue(context, entry)
      }
      return null
    } finally {
      if (delivered) AlarmCenter.delivered()
    }
  }

  private fun send(api: CareApi, entry: Confirmation): Reply {
    val reply = api.confirm(entry.key, entry.takenAt)
    val isClockAhead = reply.status == 400 && reply.serverTime in 1 until entry.takenAt
    return if (isClockAhead) api.confirm(entry.key, reply.serverTime) else reply
  }

  private fun refresh(context: Context, access: Access, api: CareApi): Outcome {
    val reply = api.alarms()
    if (reply.status == 401) return stop(context, access)
    if (!reply.accepted) return Outcome.RETRY
    AlarmCenter.received(context, Codec.schedule(reply.body), System.currentTimeMillis())
    return Outcome.DONE
  }

  private fun stop(context: Context, access: Access): Outcome {
    AlarmCenter.disconnectedByFamily(context, access.token)
    return Outcome.STOPPED
  }
}
