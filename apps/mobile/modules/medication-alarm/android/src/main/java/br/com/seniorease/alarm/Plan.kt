package br.com.seniorease.alarm

import java.time.Instant
import java.time.OffsetDateTime
import org.json.JSONArray
import org.json.JSONObject

const val RING_MS = 60_000L
const val PAUSE_MS = 120_000L
const val REPEAT_MS = RING_MS + PAUSE_MS
const val MAX_ROUNDS = 10
const val SNOOZE_MS = 10 * 60_000L
const val SAME_SNOOZE_MS = 3 * 60_000L
const val LATE_LIMIT_MS = 2 * 60 * 60_000L
const val NEW_DOSE_GRACE_MS = 15 * 60_000L
const val KEEP_PAST_MS = 12 * 60 * 60_000L
const val CHECK_AHEAD_MS = 3 * 60_000L
const val OLD_LIST_MS = 24 * 60 * 60_000L
const val RECENTLY_TAKEN_MS = 4 * 60 * 60_000L
const val STALE_MS = 48 * 60 * 60_000L
const val STALE_REPEAT_MS = 24 * 60 * 60_000L
const val MAX_ARMED = 200
const val TEST_MEDICATION = "test"

data class DoseKey(val medicationId: String, val scheduledFor: Long)

data class Dose(
  val key: DoseKey,
  val time: String,
  val name: String,
  val instructions: String = "",
  val confirmed: Boolean = false,
  val snoozedUntil: Long? = null,
  val rounds: Int = 0,
  val retryAt: Long? = null,
  val closed: Boolean = false
) {
  val isTest get() = key.medicationId == TEST_MEDICATION
  val base get() = snoozedUntil ?: key.scheduledFor
  val waiting get() = !confirmed && !closed && rounds > 0
  val repeated get() = !isTest && (rounds > 1 || snoozedUntil != null)
  val ringAt
    get() = when {
      confirmed || closed -> null
      rounds > 0 -> retryAt
      else -> base
    }
}

data class Confirmation(val key: DoseKey, val name: String, val time: String, val takenAt: Long)

data class AlarmState(
  val personId: String = "",
  val personName: String = "",
  val connectedAt: Long = 0,
  val syncedAt: Long = 0,
  val staleWarnedAt: Long = 0,
  val doses: List<Dose> = emptyList(),
  val queue: List<Confirmation> = emptyList(),
  val armed: List<Long> = emptyList(),
  val taken: Map<String, Long> = emptyMap()
) {
  val connected get() = personId.isNotEmpty()
  val updatedAt get() = maxOf(connectedAt, syncedAt)
  val waiting get() = doses.filter { it.waiting }
}

data class Schedule(val personId: String, val personName: String, val doses: List<Dose>)

object Plan {
  fun fire(doses: List<Dose>, now: Long): List<Dose>? {
    val due = doses.filter { dose -> dose.ringAt?.let { it <= now + 1_000 } == true }
    if (due.isEmpty()) return null
    return doses.map { dose ->
      if (dose !in due && !dose.waiting) return@map dose
      val rounds = minOf(dose.rounds + 1, MAX_ROUNDS)
      dose.copy(rounds = rounds, retryAt = if (rounds < MAX_ROUNDS) now + REPEAT_MS else null)
    }
  }

  fun expire(doses: List<Dose>, now: Long, ringing: Boolean): Pair<List<Dose>, List<Dose>> {
    val missed = mutableListOf<Dose>()
    val kept = doses.mapNotNull { dose ->
      val ringAt = dose.ringAt
      val tooLate = ringAt != null && now - ringAt > LATE_LIMIT_MS
      val gaveUp = dose.waiting && ringAt == null && !ringing
      when {
        tooLate || gaveUp -> dose.copy(closed = true, retryAt = null).also { missed += it }
        ringAt == null && !dose.waiting && now - dose.key.scheduledFor > KEEP_PAST_MS -> null
        else -> dose
      }
    }
    return kept.filterNot { it.isTest && it.closed } to missed.filterNot { it.isTest }
  }

  fun confirm(state: AlarmState, key: DoseKey, now: Long): AlarmState {
    val dose = state.doses.find { it.key == key } ?: return state
    if (dose.confirmed) return state
    if (dose.isTest) return state.copy(doses = state.doses - dose)
    val queued = state.queue.any { it.key == key }
    val entry = Confirmation(key, dose.name, dose.time, now)
    return state.copy(
      doses = state.doses.map { if (it.key == key) it.copy(confirmed = true, retryAt = null) else postpone(it, now) },
      queue = if (queued) state.queue else state.queue + entry,
      taken = state.taken.filterValues { now - it <= RECENTLY_TAKEN_MS } + (key.medicationId to now)
    )
  }

  fun refuse(state: AlarmState, entry: Confirmation) = state.copy(
    doses = state.doses.map {
      if (it.key == entry.key) it.copy(confirmed = false, closed = true, retryAt = null) else it
    },
    queue = state.queue - entry
  )

  fun snooze(doses: List<Dose>, keys: Set<DoseKey>, now: Long) = doses.map { dose ->
    if (dose.key in keys && dose.waiting) dose.copy(snoozedUntil = now + SNOOZE_MS, rounds = 0, retryAt = null)
    else postpone(dose, now)
  }

  fun asksAgain(doses: List<Dose>) = doses.isNotEmpty() && doses.all { it.repeated }

  fun question(doses: List<Dose>) =
    if (doses.size > 1) "Você já tomou seus remédios?" else "Você já tomou seu remédio?"

  fun silence(doses: List<Dose>, now: Long) = doses.map { postpone(it, now) }

  fun merge(current: List<Dose>, incoming: List<Dose>, queued: Set<DoseKey>, now: Long, first: Boolean): List<Dose> {
    val known = current.associateBy { it.key }
    val merged = incoming.distinctBy { it.key }.map { dose ->
      val current = dose.copy(
        confirmed = dose.confirmed || dose.key in queued,
        snoozedUntil = dose.snoozedUntil?.takeIf { it > now }
      )
      mergeDose(known[dose.key], current, now, first)
    }
    return (merged + current.filter { it.isTest }).sortedWith(compareBy({ it.key.scheduledFor }, { it.name }))
  }

  fun alarmTimes(doses: List<Dose>, now: Long) =
    doses.mapNotNull { it.ringAt }.map { maxOf(it, now + 2_000) }.distinct().sorted().take(MAX_ARMED)

  fun nextCheck(doses: List<Dose>, now: Long) =
    doses.filterNot { it.isTest }.mapNotNull { it.ringAt }.map { it - CHECK_AHEAD_MS }.filter { it > now }.minOrNull()

  fun nextStaleWarning(state: AlarmState, now: Long): Long? {
    if (!state.connected) return null
    val limit = state.updatedAt + STALE_MS
    val repeat = if (state.staleWarnedAt > state.updatedAt) state.staleWarnedAt + STALE_REPEAT_MS else limit
    return maxOf(limit, repeat, now + 60_000)
  }

  fun isStale(state: AlarmState, now: Long) =
    state.connected && now - state.updatedAt >= STALE_MS

  fun isOld(state: AlarmState, now: Long) =
    state.connected && state.syncedAt > 0 && now - state.syncedAt >= OLD_LIST_MS

  fun recentlyTaken(state: AlarmState, now: Long) =
    state.taken.filterValues { now - it in 0..RECENTLY_TAKEN_MS }

  private fun postpone(dose: Dose, now: Long) =
    if (dose.waiting) dose.copy(rounds = minOf(dose.rounds, MAX_ROUNDS - 1), retryAt = now + REPEAT_MS) else dose

  private fun mergeDose(known: Dose?, dose: Dose, now: Long, first: Boolean): Dose {
    if (dose.confirmed) return dose
    if (known == null) {
      val isPast = dose.base < now
      return dose.copy(closed = isPast && (first || now - dose.base > NEW_DOSE_GRACE_MS))
    }
    val snoozedUntil = latestSnooze(known.snoozedUntil, dose.snoozedUntil)
    val fresh = dose.copy(snoozedUntil = snoozedUntil)
    if (known.confirmed) return fresh.copy(closed = now - fresh.base > NEW_DOSE_GRACE_MS)
    if (snoozedUntil != known.snoozedUntil) return fresh.copy(closed = known.closed && fresh.base < now)
    return fresh.copy(rounds = known.rounds, retryAt = known.retryAt, closed = known.closed)
  }

  private fun latestSnooze(local: Long?, remote: Long?): Long? {
    if (local == null || remote == null) return local ?: remote
    return if (remote - local > SAME_SNOOZE_MS) remote else local
  }
}

object Codec {
  fun instant(value: String) = OffsetDateTime.parse(value).toInstant().toEpochMilli()

  fun iso(value: Long): String = Instant.ofEpochMilli(value).toString()

  fun schedule(body: String): Schedule {
    val json = JSONObject(body)
    val alarms = json.getJSONArray("alarms")
    return Schedule(
      json.getString("personId"),
      json.optString("personName"),
      List(alarms.length()) { index ->
        val item = alarms.getJSONObject(index)
        Dose(
          key = DoseKey(item.getString("medicationId"), instant(item.getString("scheduledFor"))),
          time = item.getString("time"),
          name = item.getString("name"),
          instructions = text(item, "instructions"),
          confirmed = item.optBoolean("confirmed"),
          snoozedUntil = text(item, "snoozedUntil").ifEmpty { null }?.let(::instant)
        )
      }
    )
  }

  fun doseBody(key: DoseKey, takenAt: Long? = null) = JSONObject()
    .put("medicationId", key.medicationId)
    .put("scheduledFor", iso(key.scheduledFor))
    .apply { if (takenAt != null) put("takenAt", iso(takenAt)) }
    .toString()

  fun encode(state: AlarmState): String = JSONObject()
    .put("personId", state.personId)
    .put("personName", state.personName)
    .put("connectedAt", state.connectedAt)
    .put("syncedAt", state.syncedAt)
    .put("staleWarnedAt", state.staleWarnedAt)
    .put("armed", JSONArray(state.armed))
    .put("taken", JSONObject(state.taken))
    .put("doses", JSONArray(state.doses.map(::encodeDose)))
    .put("queue", JSONArray(state.queue.map(::encodeConfirmation)))
    .toString()

  fun decode(value: String): AlarmState {
    val json = JSONObject(value)
    val armed = json.getJSONArray("armed")
    val taken = json.getJSONObject("taken")
    return AlarmState(
      personId = json.getString("personId"),
      personName = json.getString("personName"),
      connectedAt = json.getLong("connectedAt"),
      syncedAt = json.getLong("syncedAt"),
      staleWarnedAt = json.getLong("staleWarnedAt"),
      doses = objects(json.getJSONArray("doses")).map(::decodeDose),
      queue = objects(json.getJSONArray("queue")).map(::decodeConfirmation),
      armed = List(armed.length()) { armed.getLong(it) },
      taken = taken.keys().asSequence().associateWith { taken.getLong(it) }
    )
  }

  private fun encodeDose(dose: Dose) = JSONObject()
    .put("medicationId", dose.key.medicationId)
    .put("scheduledFor", dose.key.scheduledFor)
    .put("time", dose.time)
    .put("name", dose.name)
    .put("instructions", dose.instructions)
    .put("confirmed", dose.confirmed)
    .putOpt("snoozedUntil", dose.snoozedUntil)
    .put("rounds", dose.rounds)
    .putOpt("retryAt", dose.retryAt)
    .put("closed", dose.closed)

  private fun decodeDose(json: JSONObject) = Dose(
    key = keyOf(json),
    time = json.getString("time"),
    name = json.getString("name"),
    instructions = json.getString("instructions"),
    confirmed = json.getBoolean("confirmed"),
    snoozedUntil = number(json, "snoozedUntil"),
    rounds = json.getInt("rounds"),
    retryAt = number(json, "retryAt"),
    closed = json.getBoolean("closed")
  )

  private fun encodeConfirmation(entry: Confirmation) = JSONObject()
    .put("medicationId", entry.key.medicationId)
    .put("scheduledFor", entry.key.scheduledFor)
    .put("name", entry.name)
    .put("time", entry.time)
    .put("takenAt", entry.takenAt)

  private fun decodeConfirmation(json: JSONObject) =
    Confirmation(keyOf(json), json.getString("name"), json.getString("time"), json.getLong("takenAt"))

  private fun keyOf(json: JSONObject) = DoseKey(json.getString("medicationId"), json.getLong("scheduledFor"))

  private fun objects(array: JSONArray) = List(array.length()) { array.getJSONObject(it) }

  private fun number(json: JSONObject, name: String) = if (json.has(name)) json.getLong(name) else null

  private fun text(json: JSONObject, name: String) = if (json.isNull(name)) "" else json.getString(name)
}
