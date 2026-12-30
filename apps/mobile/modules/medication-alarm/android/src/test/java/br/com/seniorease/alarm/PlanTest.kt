package br.com.seniorease.alarm

import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private const val MINUTE = 60_000L
private const val HOUR = 60 * MINUTE
private const val NOW = 1_800_000_000_000L

class PlanTest {
  private fun dose(id: String, at: Long = NOW) = Dose(DoseKey(id, at), "08:00", "Remédio $id")

  private fun merge(current: List<Dose>, incoming: List<Dose>, now: Long = NOW, first: Boolean = false) =
    Plan.merge(current, incoming, emptySet(), now, first)

  @Test
  fun `doses at the same time ring once and together`() {
    val doses = listOf(dose("a"), dose("b"), dose("c", NOW + HOUR))
    assertEquals(listOf(NOW, NOW + HOUR), Plan.alarmTimes(doses, NOW - MINUTE))
    val rung = Plan.fire(doses, NOW)!!
    assertEquals(listOf("a", "b"), rung.filter { it.waiting }.map { it.key.medicationId })
  }

  @Test
  fun `nothing rings before its time`() = assertNull(Plan.fire(listOf(dose("a", NOW + MINUTE)), NOW))

  @Test
  fun `a dose confirmed ten minutes early never rings`() {
    val early = NOW - 10 * MINUTE
    val state = Plan.confirm(AlarmState("p", "Lúcia", doses = listOf(dose("a"))), DoseKey("a", NOW), early)
    assertTrue(Plan.alarmTimes(state.doses, early).isEmpty())
    assertNull(Plan.fire(state.doses, NOW))
    assertEquals(early, state.queue.single().takenAt)
    assertNull(merge(listOf(dose("a")), listOf(dose("a").copy(confirmed = true)), early).single().ringAt)
  }

  @Test
  fun `a waiting dose joins the next one that rings`() {
    val first = Plan.fire(listOf(dose("a"), dose("b", NOW + MINUTE)), NOW)!!
    val both = Plan.fire(first, NOW + MINUTE)!!
    assertEquals(1, Plan.alarmTimes(both, NOW + MINUTE).size)
    assertEquals(listOf(2, 1), both.map { it.rounds })
  }

  @Test
  fun `rings with pauses until the limit and then reports the missed dose`() {
    var doses = listOf(dose("a"))
    var now = NOW
    repeat(MAX_ROUNDS) {
      doses = Plan.fire(doses, now)!!
      doses = Plan.expire(doses, now, true).first
      now = doses.single().retryAt ?: now
    }
    val (left, missed) = Plan.expire(doses, now + RING_MS, false)
    assertEquals(1, missed.size)
    assertNull(left.single().ringAt)
  }

  @Test
  fun `confirming one dose keeps the others waiting and queues it once`() {
    val state = AlarmState(personId = "p", doses = Plan.fire(listOf(dose("a"), dose("b")), NOW)!!)
    val once = Plan.confirm(state, DoseKey("a", NOW), NOW + 5_000)
    val twice = Plan.confirm(once, DoseKey("a", NOW), NOW + 9_000)
    assertEquals(listOf(NOW + 5_000), twice.queue.map { it.takenAt })
    assertEquals(listOf("b"), twice.waiting.map { it.key.medicationId })
    assertEquals(NOW + 5_000 + REPEAT_MS, twice.waiting.single().retryAt)
  }

  @Test
  fun `opening the medicines without answering rings again in three minutes with the question`() {
    val first = Plan.fire(listOf(dose("a")), NOW)!!
    assertFalse(Plan.asksAgain(first))
    val opened = Plan.silence(first, NOW + 10_000)
    assertEquals(listOf(NOW + 10_000 + 3 * MINUTE), Plan.alarmTimes(opened, NOW + 10_000))
    assertTrue(Plan.asksAgain(Plan.fire(opened, NOW + 10_000 + 3 * MINUTE)!!))
  }

  @Test
  fun `asks after a snooze, but not when a new medicine joins or in the test`() {
    val snoozed = Plan.snooze(Plan.fire(listOf(dose("a")), NOW)!!, setOf(DoseKey("a", NOW)), NOW)
    val again = Plan.fire(snoozed, NOW + SNOOZE_MS)!!
    assertTrue(Plan.asksAgain(again))
    assertFalse(Plan.asksAgain(again + Plan.fire(listOf(dose("b")), NOW)!!))
    assertFalse(Plan.asksAgain(listOf(dose(TEST_MEDICATION).copy(rounds = MAX_ROUNDS))))
  }

  @Test
  fun `an answer in the last round still gives another round to the rest`() {
    val doses = listOf(dose("a"), dose("b")).map { it.copy(rounds = MAX_ROUNDS) }
    val state = Plan.confirm(AlarmState(personId = "p", doses = doses), DoseKey("a", NOW), NOW)
    assertTrue(Plan.expire(state.doses, NOW, false).second.isEmpty())
  }

  @Test
  fun `snooze rings ten minutes later by the clock of the phone`() {
    val ringing = Plan.fire(listOf(dose("a")), NOW)!!
    val snoozed = Plan.snooze(ringing, setOf(DoseKey("a", NOW)), NOW + 20_000)
    assertEquals(listOf(NOW + 20_000 + SNOOZE_MS), Plan.alarmTimes(snoozed, NOW + 20_000))
  }

  @Test
  fun `an old deadline from the server never changes a snooze made here`() {
    val snoozed = Plan.snooze(Plan.fire(listOf(dose("a")), NOW)!!, setOf(DoseKey("a", NOW)), NOW + 5 * MINUTE)
    for (old in listOf(null, NOW - HOUR, NOW + 6 * MINUTE, NOW + 16 * MINUTE)) {
      val merged = merge(snoozed, listOf(dose("a").copy(snoozedUntil = old)), NOW + 5 * MINUTE)
      assertEquals(NOW + 5 * MINUTE + SNOOZE_MS, merged.single().ringAt)
    }
  }

  @Test
  fun `an old deadline does not stop a dose that is already ringing`() {
    val ringing = Plan.fire(listOf(dose("a")), NOW)!!
    val merged = merge(ringing, listOf(dose("a").copy(snoozedUntil = NOW - MINUTE)), NOW + 1_000)
    assertEquals(ringing.single().retryAt, merged.single().ringAt)
    assertTrue(merged.single().waiting)
  }

  @Test
  fun `a snooze made on the site moves the alarm`() {
    val merged = merge(listOf(dose("a")), listOf(dose("a").copy(snoozedUntil = NOW + 9 * MINUTE)))
    assertEquals(NOW + 9 * MINUTE, merged.single().ringAt)
  }

  @Test
  fun `a queued answer wins over an older list`() {
    val merged = Plan.merge(listOf(dose("a")), listOf(dose("a")), setOf(DoseKey("a", NOW)), NOW, false)
    assertTrue(merged.single().confirmed)
  }

  @Test
  fun `doses confirmed or removed elsewhere stop ringing`() {
    val current = Plan.fire(listOf(dose("a"), dose("b")), NOW)!!
    val merged = merge(current, listOf(dose("a").copy(confirmed = true)), NOW + 1_000)
    assertEquals(1, merged.size)
    assertTrue(merged.none { it.waiting })
  }

  @Test
  fun `an undone confirmation is open again but only rings if it is recent`() {
    val confirmed = listOf(dose("a").copy(confirmed = true))
    assertNotNull(merge(confirmed, listOf(dose("a")), NOW + 5 * MINUTE).single().ringAt)
    val late = merge(confirmed, listOf(dose("a")), NOW + HOUR).single()
    assertNull(late.ringAt)
    assertFalse(late.confirmed)
  }

  @Test
  fun `late doses stay quiet when the phone was just connected`() {
    val late = dose("a", NOW - 5 * MINUTE)
    assertNull(merge(emptyList(), listOf(late), first = true).single().ringAt)
    assertNotNull(merge(emptyList(), listOf(late)).single().ringAt)
    assertNull(merge(emptyList(), listOf(dose("a", NOW - HOUR))).single().ringAt)
  }

  @Test
  fun `a phone that was off rings late but not after the limit`() {
    val doses = listOf(dose("a"))
    assertTrue(Plan.expire(doses, NOW + HOUR, false).second.isEmpty())
    assertEquals(listOf(NOW + HOUR + 2_000), Plan.alarmTimes(doses, NOW + HOUR))
    assertEquals(1, Plan.expire(doses, NOW + 3 * HOUR, false).second.size)
  }

  @Test
  fun `the test alarm survives a refresh and never enters the queue`() {
    val test = dose(TEST_MEDICATION).copy(rounds = MAX_ROUNDS - 1, retryAt = NOW)
    val merged = merge(listOf(test), listOf(dose("a", NOW + HOUR)))
    assertEquals(2, merged.size)
    val state = Plan.confirm(AlarmState(doses = merged), test.key, NOW)
    assertTrue(state.queue.isEmpty())
    assertEquals(1, state.doses.size)
  }

  @Test
  fun `the server is checked before the next alarm`() {
    val doses = listOf(dose("a", NOW + MINUTE), dose("b", NOW + HOUR))
    assertEquals(NOW + HOUR - CHECK_AHEAD_MS, Plan.nextCheck(doses, NOW))
  }

  @Test
  fun `warns when the list is old and repeats once a day`() {
    val state = AlarmState(personId = "p", connectedAt = NOW - HOUR, syncedAt = NOW)
    assertEquals(NOW + STALE_MS, Plan.nextStaleWarning(state, NOW))
    assertFalse(Plan.isOld(state, NOW + 23 * HOUR))
    assertTrue(Plan.isOld(state, NOW + 25 * HOUR))
    assertTrue(Plan.isStale(state, NOW + STALE_MS))
    val warned = state.copy(staleWarnedAt = NOW + STALE_MS)
    assertEquals(NOW + STALE_MS + STALE_REPEAT_MS, Plan.nextStaleWarning(warned, NOW + STALE_MS))
    assertNull(Plan.nextStaleWarning(AlarmState(), NOW))
  }

  @Test
  fun `postponing one medicine keeps asking about the other`() {
    val ringing = Plan.fire(listOf(dose("a"), dose("b")), NOW)!!
    val (a, b) = Plan.snooze(ringing, setOf(DoseKey("a", NOW)), NOW + 60_000)
    assertEquals(NOW + 60_000 + SNOOZE_MS, a.ringAt)
    assertEquals(NOW + 60_000 + REPEAT_MS, b.ringAt)
    assertTrue(b.waiting)
  }

  @Test
  fun `remembers a medicine taken in the last hours`() {
    val state = Plan.confirm(AlarmState(personId = "p", doses = listOf(dose("a"))), DoseKey("a", NOW), NOW)
    assertEquals(mapOf("a" to NOW), Plan.recentlyTaken(state, NOW + HOUR))
    assertTrue(Plan.recentlyTaken(state, NOW + 5 * HOUR).isEmpty())
  }

  @Test
  fun `state survives being written and read`() {
    val ringing = Plan.fire(listOf(dose("a"), dose("b").copy(instructions = "Com água")), NOW)!!
    val state = Plan.confirm(
      AlarmState("p", "Ana", 1, 2, 3, ringing, armed = listOf(NOW, NOW + 1)),
      DoseKey("a", NOW),
      NOW
    )
    assertEquals(state, Codec.decode(Codec.encode(state)))
  }

  @Test
  fun `reads the list of the server`() {
    val schedule = Codec.schedule(
      """{"personId":"p","personName":"Ana","alarms":[{"medicationId":"m","scheduledFor":"2026-12-28T11:00:00.000Z",
      "time":"08:00","name":"Losartana","instructions":"","confirmed":false,"snoozedUntil":null}]}"""
    )
    val dose = schedule.doses.single()
    assertNull(dose.snoozedUntil)
    assertEquals("2026-12-28T11:00:00Z", Codec.iso(dose.key.scheduledFor))
    assertEquals("""{"medicationId":"m","scheduledFor":"2026-12-28T11:00:00Z"}""".length, Codec.doseBody(dose.key).length)
  }

  @Test
  fun `a refused answer leaves the queue and does not ring the same dose again`() {
    val rung = AlarmState(personId = "p", doses = Plan.fire(listOf(dose("a"), dose("a", NOW + HOUR)), NOW)!!)
    val answered = Plan.confirm(rung, DoseKey("a", NOW), NOW + 5_000)
    val refused = Plan.refuse(answered, answered.queue.single())
    assertTrue(refused.queue.isEmpty())
    val merged = merge(refused.doses, listOf(dose("a"), dose("a", NOW + HOUR)), NOW + 10_000)
    assertEquals(listOf(NOW + HOUR), Plan.alarmTimes(merged, NOW + 10_000))
    assertTrue(merged.none { it.waiting })
  }

  @Test
  fun `only a refusal with an explanation is final`() {
    assertTrue(Reply(404, """{"statusCode":404}""", 0).refused)
    assertFalse(Reply(404, "<html>", 0).refused)
    assertFalse(Reply(200, "<html>", 0).accepted)
    assertFalse(Reply(503, "", 0).accepted)
    assertTrue(Reply(200, """{"personId":"p"}""", 0).accepted)
  }

  @Test
  fun `writes the day of the last update in plain words`() {
    val zone = ZoneId.of("America/Sao_Paulo")
    val now = Codec.instant("2026-12-28T15:00:00Z")
    assertEquals("ontem às 11:30", Clock.dayAndTime(Codec.instant("2026-12-27T14:30:00Z"), now, zone))
    assertEquals("20/12 às 11:30", Clock.dayAndTime(Codec.instant("2026-12-20T14:30:00Z"), now, zone))
  }
}
