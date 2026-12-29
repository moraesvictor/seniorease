package br.com.seniorease.alarm

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowInsets
import android.view.WindowManager
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

class AlarmActivity : Activity(), AlarmCenter.Listener {
  private val handler = Handler(Looper.getMainLooper())
  private val shown = linkedMapOf<DoseKey, Dose>()
  private val answered = linkedMapOf<DoseKey, String>()
  private lateinit var list: LinearLayout
  private lateinit var footer: LinearLayout
  private lateinit var heading: TextView
  private lateinit var reminder: TextView
  private lateinit var warning: TextView
  private var taken = emptyMap<String, Long>()
  private var ignoreTouchesUntil = 0L
  private var opensMedicines = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.statusBarColor = TEAL
    window.navigationBarColor = TEAL
    heading = text("Hora do remédio", 34f, Color.WHITE, true).apply {
      gravity = Gravity.CENTER
      if (Build.VERSION.SDK_INT >= 28) isAccessibilityHeading = true
      setPadding(0, dp(20), 0, dp(20))
    }
    reminder = text("Você ainda não marcou que tomou.", 24f, Color.WHITE).apply {
      gravity = Gravity.CENTER
      setPadding(0, 0, 0, dp(20))
    }
    warning = text("", 20f, INK).apply {
      background = shape(WARM, WARM)
      setPadding(dp(16), dp(14), dp(16), dp(14))
      (layoutParams as LinearLayout.LayoutParams).bottomMargin = dp(16)
    }
    list = column()
    footer = column().apply { setPadding(0, dp(28), 0, dp(20)) }
    setContentView(column().apply {
      setBackgroundColor(TEAL)
      setPadding(dp(20), 0, dp(20), 0)
      addView(ScrollView(this@AlarmActivity).apply {
        isFillViewport = true
        addView(column().apply {
          gravity = Gravity.CENTER_VERTICAL
          addView(heading)
          addView(reminder)
          addView(warning)
          addView(list)
        })
      }, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
      addView(footer)
      setOnApplyWindowInsetsListener { view, insets -> pad(view, insets) }
    })
    if (Build.VERSION.SDK_INT >= 28) heading.accessibilityPaneTitle = getString(R.string.alarm_title)
    opensMedicines = savedInstanceState == null && intent.action == MEDICINES
  }

  override fun onStart() {
    super.onStart()
    AlarmCenter.listen(this)
    refresh()
  }

  override fun onResume() {
    super.onResume()
    if (!opensMedicines) return
    opensMedicines = false
    openMedicines()
  }

  override fun onStop() {
    AlarmCenter.unlisten(this)
    super.onStop()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    opensMedicines = intent.action == MEDICINES
    refresh()
  }

  override fun onAlarmsChanged() {
    handler.post(::refresh)
  }

  override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
    val isVolume = keyCode == KeyEvent.KEYCODE_VOLUME_DOWN || keyCode == KeyEvent.KEYCODE_VOLUME_UP
    if (!isVolume) return super.onKeyDown(keyCode, event)
    if (AlarmCenter.ringing && event.repeatCount == 0) AlarmCenter.silence(this)
    return true
  }

  override fun onKeyUp(keyCode: Int, event: KeyEvent) =
    keyCode == KeyEvent.KEYCODE_VOLUME_DOWN || keyCode == KeyEvent.KEYCODE_VOLUME_UP || super.onKeyUp(keyCode, event)

  private fun refresh() {
    if (isFinishing) return
    val state = AlarmCenter.state(this)
    val current = state.waiting.associateBy { it.key }
    val now = System.currentTimeMillis()
    val isOld = Plan.isOld(state, now) && current.keys.any { it.medicationId != TEST_MEDICATION }
    warning.visibility = if (isOld) View.VISIBLE else View.GONE
    warning.text = "Lista de remédios sem atualizar desde ${Clock.dayAndTime(state.syncedAt, now)}. Se mudou algum horário, fale com sua família."
    taken = Plan.recentlyTaken(state, now)
    val before = shown.toMap() to answered.toMap()
    for (key in shown.keys.toList()) {
      if (key in current || key in answered) continue
      if (state.doses.any { it.key == key && it.confirmed }) answered[key] = "Já estava confirmado" else shown.remove(key)
    }
    current.forEach { (key, dose) -> if (key !in answered) shown[key] = dose }
    if (AlarmCenter.ringing) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    if (shown.isEmpty()) return finish()
    if (before != shown.toMap() to answered.toMap() || list.childCount == 0) render()
  }

  private fun render() {
    ignoreTouchesUntil = SystemClock.uptimeMillis() + SETTLE_MS
    val isDone = shown.keys.all { it in answered }
    val open = shown.values.filter { it.key !in answered }
    val asks = Plan.asksAgain(open)
    heading.text = if (isDone) "Tudo certo!" else if (asks) Plan.question(open) else getString(R.string.alarm_title)
    reminder.visibility = if (asks) View.VISIBLE else View.GONE
    footer.visibility = if (isDone) View.GONE else View.VISIBLE
    footer.removeAllViews()
    if (asks) addNotYet() else addMedicines()
    list.removeAllViews()
    shown.values.forEach { dose -> list.addView(answered[dose.key]?.let { done(dose, it) } ?: card(dose, asks)) }
    if (isDone) handler.postDelayed({ finish() }, DONE_MS)
  }

  private fun addMedicines() {
    footer.addView(button("Meus remédios", 32f, YELLOW, INK, YELLOW, ::openMedicines).apply { minimumHeight = dp(96) })
    footer.addView(caption("O alarme para e o aplicativo abre"))
  }

  private fun addNotYet() {
    footer.addView(button("Ainda não", 28f, Color.TRANSPARENT, Color.WHITE, Color.WHITE) {
      AlarmCenter.snooze(this, shown.keys - answered.keys)
      finish()
    })
    footer.addView(caption("Toca de novo em 10 minutos"))
  }

  private fun caption(value: String) = text(value, 19f, Color.WHITE).apply {
    gravity = Gravity.CENTER
    setPadding(0, dp(10), 0, 0)
  }

  private fun openMedicines() {
    val open = shown.values.filter { it.key !in answered }
    if (open.isNotEmpty() && open.all { it.isTest }) return open.forEach(::confirm)
    AlarmCenter.silence(this)
    val keyguard = getSystemService(KeyguardManager::class.java)
    if (!keyguard.isKeyguardLocked) return openApp()
    keyguard.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
      override fun onDismissSucceeded() = openApp()
    })
  }

  private fun openApp() {
    AlarmCenter.requestMedicines()
    packageManager.getLaunchIntentForPackage(packageName)?.let(::startActivity)
    finish()
  }

  private fun card(dose: Dose, asks: Boolean) = panel(CREAM).apply {
    if (!dose.isTest) addView(text("Das ${dose.time}", 22f, MUTED))
    addView(text(dose.name, 34f, INK, true).also(::keepWordsWhole))
    if (dose.instructions.isNotBlank()) {
      addView(text(dose.instructions, 24f, INK).apply { setPadding(0, dp(6), 0, 0) })
    }
    taken[dose.key.medicationId]?.let {
      addView(text("Você já marcou este remédio às ${Clock.time(it)}. Na dúvida, fale com sua família antes de tomar.", 21f, RED, true).apply {
        setPadding(0, dp(12), 0, 0)
      })
    }
    if (!asks) return@apply
    addView(button("Sim, já tomei", 32f, YELLOW, INK, YELLOW) { confirm(dose) }.apply {
      minimumHeight = dp(96)
      contentDescription = "Sim, já tomei ${dose.name}, das ${dose.time}"
      (layoutParams as LinearLayout.LayoutParams).topMargin = dp(20)
    })
  }

  private fun done(dose: Dose, message: String) = panel(GREEN_SOFT).apply {
    gravity = Gravity.CENTER_HORIZONTAL
    addView(ImageView(context).apply {
      setImageResource(R.drawable.ic_check_circle)
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }, LinearLayout.LayoutParams(dp(72), dp(72)))
    addView(text(message, 28f, GREEN, true).apply { gravity = Gravity.CENTER })
    addView(text(dose.name, 24f, GREEN).apply { gravity = Gravity.CENTER })
  }

  private fun confirm(dose: Dose) {
    answered[dose.key] = if (dose.isTest) "O alarme funciona" else "Anotado"
    AlarmCenter.confirm(this, dose.key)
    render()
    list.announceForAccessibility("${answered[dose.key]}. ${dose.name}")
  }

  private fun panel(color: Int) = column().apply {
    background = shape(color, color)
    setPadding(dp(20), dp(20), dp(20), dp(20))
    layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { bottomMargin = dp(16) }
  }

  private fun column() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

  private fun text(value: String, size: Float, color: Int, strong: Boolean = false) = TextView(this).apply {
    text = value
    typeface = font(strong)
    setTextColor(color)
    scale(this, size)
    layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT)
  }

  private fun button(value: String, size: Float, fill: Int, color: Int, border: Int, action: () -> Unit) =
    Button(this).apply {
      text = value
      typeface = font(true)
      isAllCaps = false
      stateListAnimator = null
      minimumHeight = dp(72)
      setTextColor(color)
      setPadding(dp(16), dp(14), dp(16), dp(14))
      scale(this, size)
      background = RippleDrawable(ColorStateList.valueOf(0x33000000), shape(fill, border), shape(Color.WHITE, Color.WHITE))
      filterTouchesWhenObscured = true
      layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT)
      setOnClickListener { if (SystemClock.uptimeMillis() >= ignoreTouchesUntil) action() }
    }

  private fun shape(fill: Int, border: Int) = GradientDrawable().apply {
    setColor(fill)
    setStroke(dp(2), border)
    cornerRadius = dp(18).toFloat()
  }

  private fun scale(view: TextView, size: Float) {
    val fontScale = resources.configuration.fontScale.coerceIn(1f, 1.25f)
    view.setTextSize(TypedValue.COMPLEX_UNIT_DIP, size * fontScale)
  }

  private fun keepWordsWhole(view: TextView) {
    val room = resources.displayMetrics.widthPixels - dp(84)
    val longest = view.text.split(" ").maxOf { view.paint.measureText(it) }
    if (longest <= room) return
    view.setTextSize(TypedValue.COMPLEX_UNIT_PX, maxOf(view.textSize * room / longest, dp(24).toFloat()))
  }

  private fun font(strong: Boolean): Typeface =
    Typeface.createFromAsset(assets, "fonts/AtkinsonHyperlegibleNext${if (strong) "_bold" else ""}.ttf")

  @Suppress("DEPRECATION")
  private fun pad(view: View, insets: WindowInsets): WindowInsets {
    view.setPadding(
      dp(20) + insets.systemWindowInsetLeft,
      insets.systemWindowInsetTop,
      dp(20) + insets.systemWindowInsetRight,
      insets.systemWindowInsetBottom
    )
    return insets.consumeSystemWindowInsets()
  }

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

  companion object {
    private const val SETTLE_MS = 1_000L
    private const val DONE_MS = 5_000L
    private val TEAL = Color.parseColor("#135A5B")
    private val YELLOW = Color.parseColor("#F4BD55")
    private val CREAM = Color.parseColor("#FFFEFB")
    private val INK = Color.parseColor("#2A2420")
    private val WARM = Color.parseColor("#F9E7C4")
    private val RED = Color.parseColor("#A3232B")
    private val MUTED = Color.parseColor("#5A5048")
    private val GREEN = Color.parseColor("#1C5A2C")
    private val GREEN_SOFT = Color.parseColor("#E4F2E4")

    private const val MEDICINES = "br.com.seniorease.alarm.MEDICINES"

    fun medicinesIntent(context: Context): Intent = intent(context).setAction(MEDICINES)

    fun intent(context: Context): Intent =
      Intent(context, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
  }
}
