#!/usr/bin/env bash
set -uo pipefail

PKG=br.com.seniorease.alarmlab
OUT=alarm-lab-results
mkdir -p "$OUT"
failures=0

note() { echo "$1" | tee -a "$OUT/summary.txt"; }
check() {
  if [ "$2" = yes ]; then note "PASS $1"; else note "FAIL $1"; failures=$((failures + 1)); fi
}
dump() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb exec-out cat /sdcard/ui.xml 2>/dev/null
}
tap() {
  local point
  for _ in $(seq 15); do
    point=$(dump | python3 -c '
import re, sys
found = re.search(r"text=\"" + re.escape(sys.argv[1]) + r"\"[^>]*?bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", sys.stdin.read())
if found:
    a, b, c, d = map(int, found.groups())
    print((a + c) // 2, (b + d) // 2)
' "$1")
    if [ -n "$point" ]; then adb shell input tap $point; return 0; fi
    sleep 2
  done
  note "NOT FOUND $1"
  failures=$((failures + 1))
  adb exec-out screencap -p > "$OUT/not-found-$failures.png"
  return 1
}
service_up() { adb shell dumpsys activity services "$PKG" | grep -q "isForeground=true"; }
wait_ring() {
  for _ in $(seq "$1"); do service_up && { echo yes; return; }; sleep 2; done
  echo no
}
sounding() { adb shell dumpsys audio | grep -E "USAGE_ALARM" | grep -q "state:started" && echo yes || echo no; }
on_screen() { adb shell dumpsys activity activities | grep -E "ResumedActivity" | grep -q AlarmActivity && echo yes || echo no; }
confirm_dose() {
  if [ "$(on_screen)" = yes ]; then
    note "confirming on the full screen"
  else
    note "confirming on the notification"
    adb shell cmd statusbar expand-notifications
    sleep 2
  fi
  tap "Já tomei"
  sleep 3
  adb shell cmd statusbar collapse
}
wait_boot() {
  adb wait-for-device
  for _ in $(seq 90); do
    [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && return
    sleep 2
  done
}
open_app() {
  adb shell input keyevent KEYCODE_WAKEUP
  adb shell wm dismiss-keyguard
  adb shell am start -W -n "$PKG/.MainActivity" >/dev/null
  sleep 5
}

adb install -r -g "$1"
adb logcat -c
open_app
adb exec-out screencap -p > "$OUT/1-lab.png"

note "Scenario 1: offline, app closed, screen off, deep sleep"
adb shell svc wifi disable
adb shell svc data disable
tap "Tocar em 1 min"
sleep 2
adb shell input keyevent KEYCODE_HOME
sleep 2
adb shell am kill "$PKG"
sleep 2
check "app process closed" "$([ -z "$(adb shell pidof "$PKG")" ] && echo yes || echo no)"
adb shell input keyevent KEYCODE_SLEEP
adb shell dumpsys battery unplug
note "deep sleep: $(adb shell dumpsys deviceidle force-idle | tr -d '\r')"
check "rings" "$(wait_ring 50)"
sleep 4
check "alarm sound playing" "$(sounding)"
check "full screen over lock" "$(on_screen)"
adb exec-out screencap -p > "$OUT/2-ringing.png"

note "Scenario 2: nobody answers, rings again"
for _ in $(seq 45); do service_up || break; sleep 2; done
check "pauses after one minute" "$(service_up && echo no || echo yes)"
check "rings again" "$(wait_ring 50)"
sleep 4
confirm_dose
check "stops after confirming" "$(service_up && echo no || echo yes)"
sleep 70
check "stays quiet after confirming" "$(service_up && echo no || echo yes)"
adb shell dumpsys deviceidle unforce >/dev/null
adb shell dumpsys battery reset

note "Scenario 2b: confirms on the full screen"
open_app
tap "Tocar em 1 min"
sleep 2
adb shell input keyevent KEYCODE_SLEEP
check "rings" "$(wait_ring 50)"
sleep 4
check "full screen over lock" "$(on_screen)"
confirm_dose
check "stops after confirming" "$(service_up && echo no || echo yes)"

note "Scenario 3: phone restarts before the time"
open_app
tap "Tocar em 1 min"
sleep 2
adb reboot
sleep 10
wait_boot
check "rings after restart" "$(wait_ring 90)"
sleep 5
adb exec-out screencap -p > "$OUT/3-after-restart.png"
confirm_dose
check "stops after confirming" "$(service_up && echo no || echo yes)"
open_app
adb shell input swipe 500 1500 500 200
adb shell input swipe 500 1500 500 200
sleep 2
adb exec-out screencap -p > "$OUT/4-history.png"
dump | grep -oE 'text="[^"]*(atraso|tocando|recuperado|Confirmado|respondeu|marcado)[^"]*"' | tee -a "$OUT/summary.txt"
adb logcat -d -v time AndroidRuntime:E ActivityManager:W AlarmManager:W "*:S" > "$OUT/logcat.txt"
note "Failures: $failures"
exit "$failures"
