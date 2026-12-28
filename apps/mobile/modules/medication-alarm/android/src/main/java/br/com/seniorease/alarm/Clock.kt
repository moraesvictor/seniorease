package br.com.seniorease.alarm

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter

object Clock {
  private val TIME = DateTimeFormatter.ofPattern("HH:mm")
  private val DAY = DateTimeFormatter.ofPattern("dd/MM")

  fun time(instant: Long, zone: ZoneId = ZoneId.systemDefault()): String =
    Instant.ofEpochMilli(instant).atZone(zone).format(TIME)

  fun dayAndTime(instant: Long, now: Long, zone: ZoneId = ZoneId.systemDefault()): String {
    val date = Instant.ofEpochMilli(instant).atZone(zone).toLocalDate()
    val today: LocalDate = Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
    val day = if (date == today.minusDays(1)) "ontem" else date.format(DAY)
    return "$day às ${time(instant, zone)}"
  }
}
