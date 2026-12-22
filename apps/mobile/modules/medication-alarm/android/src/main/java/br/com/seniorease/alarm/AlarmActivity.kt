package br.com.seniorease.alarm

import android.app.Activity
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

class AlarmActivity : Activity() {
  private val handler = Handler(Looper.getMainLooper())
  private val watch = object : Runnable {
    override fun run() {
      if (AlarmStore(this@AlarmActivity).phase != AlarmStore.RINGING) finish()
      else handler.postDelayed(this, 500)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    val content = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(dp(24), dp(48), dp(24), dp(48))
      addView(text("Hora do remédio", 36f, true))
      addView(text(AlarmStore(this@AlarmActivity).label, 28f, false))
      addView(button("Já tomei", "#F4BD55") { AlarmScheduler.confirm(this@AlarmActivity) })
      addView(button("Lembrar em 1 minuto", "#FFFFFF") {
        AlarmScheduler.nextRound(this@AlarmActivity, "Pediu para lembrar depois")
        AlarmService.stop(this@AlarmActivity)
      })
    }
    setContentView(ScrollView(this).apply {
      isFillViewport = true
      setBackgroundColor(Color.parseColor("#135A5B"))
      addView(content)
    })
  }

  override fun onResume() {
    super.onResume()
    handler.post(watch)
  }

  override fun onPause() {
    handler.removeCallbacks(watch)
    super.onPause()
  }

  private fun text(value: String, size: Float, strong: Boolean) = TextView(this).apply {
    text = value
    textSize = size
    gravity = Gravity.CENTER
    setTextColor(Color.WHITE)
    if (strong) setTypeface(typeface, android.graphics.Typeface.BOLD)
    layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { bottomMargin = dp(24) }
  }

  private fun button(value: String, color: String, action: () -> Unit) = Button(this).apply {
    text = value
    textSize = 26f
    isAllCaps = false
    minimumHeight = dp(88)
    setTextColor(Color.parseColor("#1D2B2A"))
    background = GradientDrawable().apply {
      setColor(Color.parseColor(color))
      cornerRadius = dp(16).toFloat()
    }
    layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(20) }
    setOnClickListener {
      action()
      finish()
    }
  }

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
}
