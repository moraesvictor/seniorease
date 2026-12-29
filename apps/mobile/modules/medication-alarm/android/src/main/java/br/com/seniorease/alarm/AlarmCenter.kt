package br.com.seniorease.alarm

import android.content.Context
import java.util.concurrent.CopyOnWriteArraySet
import kotlin.concurrent.thread

object AlarmCenter {
  interface Listener {
    fun onAlarmsChanged()
    fun onDelivered() {}
    fun onMedicinesRequested() {}
  }

  private val lock = Any()
  private val listeners = CopyOnWriteArraySet<Listener>()

  @Volatile
  private var ringingUntil = 0L

  @Volatile
  private var medicinesRequested = false

  val ringing get() = System.currentTimeMillis() < ringingUntil

  fun listen(listener: Listener) = listeners.add(listener)

  fun unlisten(listener: Listener) = listeners.remove(listener)

  fun delivered() = listeners.forEach { it.onDelivered() }

  fun requestMedicines() {
    medicinesRequested = true
    listeners.forEach { it.onMedicinesRequested() }
  }

  fun takeMedicinesRequest() = medicinesRequested.also { medicinesRequested = false }

  fun state(context: Context) = synchronized(lock) { AlarmStore(context).read() }

  fun connect(context: Context, access: Access) {
    val current = state(context)
    if (current.personId != access.personId) wipe(context)
    if (Vault.read(context) != access) Vault.save(context, access)
    change(context) { state, now ->
      state.copy(personId = access.personId, connectedAt = if (state.connected) state.connectedAt else now)
    }
    Notices.cancelDisconnected(context)
    SyncWork.repeat(context)
    sync(context)
  }

  fun disconnect(context: Context) {
    val access = Vault.read(context)
    val queue = state(context).queue
    wipe(context)
    if (access == null || queue.isEmpty()) return
    thread { SyncEngine.lastDelivery(access, queue) }
  }

  fun disconnectedByFamily(context: Context, token: String) {
    if (Vault.read(context)?.token != token) return
    wipe(context)
    Notices.disconnected(context)
  }

  fun sync(context: Context) {
    val app = context.applicationContext
    thread { if (SyncEngine.run(app) == SyncEngine.Outcome.RETRY) SyncWork.retry(app) }
  }

  fun restore(context: Context) = change(context) { state, _ -> state }

  fun fire(context: Context): Boolean {
    var rang = false
    change(context) { state, now ->
      val doses = Plan.fire(state.doses, now) ?: return@change state
      rang = true
      ringingUntil = now + RING_MS + 10_000
      state.copy(doses = doses)
    }
    return rang
  }

  fun roundEnded(context: Context) {
    ringingUntil = 0
    change(context) { state, _ -> state }
  }

  fun silence(context: Context) {
    ringingUntil = 0
    change(context) { state, now -> state.copy(doses = Plan.silence(state.doses, now)) }
    AlarmService.stop(context)
  }

  fun confirm(context: Context, key: DoseKey) {
    var queued = false
    ringingUntil = 0
    change(context) { state, now ->
      Plan.confirm(state, key, now).also { queued = it.queue.size > state.queue.size }
    }
    AlarmService.stop(context)
    if (!queued) return
    SyncWork.deliver(context)
    sync(context)
  }

  fun snooze(context: Context, keys: Set<DoseKey>) {
    ringingUntil = 0
    change(context) { state, now -> state.copy(doses = Plan.snooze(state.doses, keys, now)) }
    AlarmService.stop(context)
    val app = context.applicationContext
    thread { SyncEngine.reportSnooze(app, keys.filterNot { it.medicationId == TEST_MEDICATION }) }
  }

  fun test(context: Context, delay: Long) = change(context) { state, now ->
    val dose = Dose(
      key = DoseKey(TEST_MEDICATION, now + delay),
      time = "agora",
      name = "Teste do alarme",
      instructions = "Não é um remédio. Toque no botão para terminar o teste.",
      rounds = MAX_ROUNDS - 1,
      retryAt = now + delay
    )
    state.copy(doses = state.doses.filterNot { it.isTest } + dose)
  }

  fun received(context: Context, schedule: Schedule, now: Long) = change(context) { state, _ ->
    if (state.personId != schedule.personId) return@change state
    val queued = state.queue.map { it.key }.toSet()
    state.copy(
      personName = schedule.personName,
      syncedAt = now,
      doses = Plan.merge(state.doses, schedule.doses, queued, now, state.syncedAt == 0L)
    )
  }

  fun removeFromQueue(context: Context, entry: Confirmation) =
    change(context) { state, _ -> state.copy(queue = state.queue - entry) }

  fun refused(context: Context, entry: Confirmation) {
    change(context) { state, _ -> Plan.refuse(state, entry) }
    Notices.refused(context, entry)
  }

  fun warnIfStale(context: Context) = change(context) { state, now ->
    if (!Plan.isStale(state, now)) return@change state
    Notices.stale(context)
    state.copy(staleWarnedAt = now)
  }

  private fun wipe(context: Context) {
    ringingUntil = 0
    SyncWork.cancel(context)
    change(context) { state, _ -> AlarmState(armed = state.armed) }
    AlarmService.stop(context)
    Vault.clear(context)
    Notices.cancelAll(context)
  }

  private fun change(context: Context, update: (AlarmState, Long) -> AlarmState) {
    val app = context.applicationContext
    var missed = emptyList<Dose>()
    val state = synchronized(lock) {
      val store = AlarmStore(app)
      val now = System.currentTimeMillis()
      val next = update(store.read(), now)
      val (doses, expired) = Plan.expire(next.doses, now, ringing)
      missed = expired
      val planned = next.copy(doses = doses)
      planned.copy(armed = AlarmScheduler.arm(app, planned, now)).also(store::write)
    }
    if (missed.isNotEmpty()) Notices.missed(app, missed)
    if (ringing && state.waiting.isEmpty()) {
      ringingUntil = 0
      AlarmService.stop(app)
    }
    if (ringing) AlarmService.refresh(app, state) else Notices.waiting(app, state)
    if (!Plan.isStale(state, System.currentTimeMillis())) Notices.cancelStale(app)
    listeners.forEach { it.onAlarmsChanged() }
  }
}
