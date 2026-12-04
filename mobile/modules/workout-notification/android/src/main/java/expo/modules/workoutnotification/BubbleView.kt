package expo.modules.workoutnotification

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.content.res.Configuration
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Build
import android.text.TextUtils
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowInsets
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import kotlin.math.hypot

private const val SIZE_DP = 100f
private const val STROKE_DP = 4f
// Room around the circle for the glow and the "!" badge
private const val PAD_DP = 16f
private const val MARGIN_DP = 12f
// A lifted grey rather than black, as in the app's own bubble
private const val CENTER = 0xFF2C2C2B.toInt()
private const val TRACK = 0x1FFFFFFF
private const val SUBTLE = 0xFF8E8E93.toInt()
private const val BADGE_ORANGE = 0xFFFF9F0A.toInt()
private const val BADGE_EDGE = 0xFF1A1A19.toInt()
private const val PREFS = "workout-bubble"

/**
 * The workout bubble as its own window over other apps, drawn to match the one inside the app:
 * a dark disc with a ring in the preset colour filling with sets done, and the clock inside; a
 * green ring draining with the rest countdown during rest. Ticks itself every second. Tap opens
 * the workout; drag to move, it snaps to the nearest side and remembers where.
 */
@SuppressLint("ViewConstructor")
class BubbleView(context: Context, private val onTap: (String) -> Unit) : View(context) {
  private val dp = resources.displayMetrics.density
  private val size = SIZE_DP * dp
  private val stroke = STROKE_DP * dp
  private val pad = PAD_DP * dp
  private val margin = MARGIN_DP * dp
  private val windowSize = (size + pad * 2).toInt()

  private val wm = context.getSystemService(WindowManager::class.java)
  private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
  private val params = WindowManager.LayoutParams(
    windowSize,
    windowSize,
    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
      WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
    PixelFormat.TRANSLUCENT,
  ).apply { gravity = Gravity.TOP or Gravity.START }

  private fun font(name: String, fallback: Typeface) = try {
    Typeface.createFromAsset(context.assets, "fonts/$name.ttf")
  } catch (e: Exception) {
    fallback
  }

  private val bold = font("Rubik-Bold", Typeface.DEFAULT_BOLD)
  private val semiBold = font("Rubik-SemiBold", Typeface.DEFAULT_BOLD)
  private val regular = font("Rubik-Regular", Typeface.DEFAULT)

  private val disc = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = CENTER }
  private val track = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeWidth = stroke
    color = TRACK
  }
  private val arc = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeWidth = stroke
    strokeCap = Paint.Cap.BUTT
  }
  private fun text(px: Float, face: Typeface) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    textSize = px * dp
    typeface = face
    textAlign = Paint.Align.CENTER
  }
  private val titlePaint = text(10f, bold).apply { letterSpacing = 0.05f }
  private val clockPaint = text(15f, bold).apply {
    color = Color.WHITE
    fontFeatureSettings = "tnum"
  }
  private val subPaint = text(10f, regular).apply { color = SUBTLE }
  private val setPaint = text(10f, semiBold).apply { color = Color.WHITE }
  private val badgePaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val bangPaint = text(12f, bold).apply { color = BADGE_EDGE }
  private val ringBox = RectF()

  private val slop = ViewConfiguration.get(context).scaledTouchSlop
  private var downX = 0f
  private var downY = 0f
  private var startX = 0
  private var startY = 0
  private var dragging = false
  private var settle: ValueAnimator? = null

  private val tick = object : Runnable {
    override fun run() {
      refresh()
      // Lands just after each new second, so the clock never skips one
      postDelayed(this, 1000 - System.currentTimeMillis() % 1000 + 10)
    }
  }

  init {
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_YES
    isClickable = true
  }

  fun show() {
    if (isAttachedToWindow) return
    placeAtSaved()
    wm.addView(this, params)
  }

  fun hide() {
    if (!isAttachedToWindow) return
    settle?.cancel()
    wm.removeView(this)
  }

  fun refresh() {
    val state = BubbleStore.state ?: return
    val face = faceFor(state, System.currentTimeMillis())
    contentDescription = if (face.resting) {
      "Rest ${face.clock} left, open workout"
    } else {
      "Workout ${face.clock}${if (face.stale) ", still running after 6 hours" else ""}, open"
    }
    invalidate()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    tick.run()
  }

  override fun onDetachedFromWindow() {
    removeCallbacks(tick)
    super.onDetachedFromWindow()
  }

  override fun onConfigurationChanged(newConfig: Configuration?) {
    super.onConfigurationChanged(newConfig)
    // Rotated: the saved spot may now be off screen
    if (isAttachedToWindow) {
      placeAtSaved()
      wm.updateViewLayout(this, params)
    }
  }

  override fun onDraw(canvas: Canvas) {
    val state = BubbleStore.state ?: return
    val face = faceFor(state, System.currentTimeMillis())
    val cx = pad + size / 2
    val cy = pad + size / 2
    val r = size / 2

    // The glow: a soft shadow in the ring's colour around the disc
    disc.setShadowLayer(14 * dp, 0f, 0f, withAlpha(face.ringColor, 0.75f))
    canvas.drawCircle(cx, cy, r, disc)

    val ringR = r - stroke / 2
    canvas.drawCircle(cx, cy, ringR, track)
    ringBox.set(cx - ringR, cy - ringR, cx + ringR, cy + ringR)
    arc.color = face.ringColor
    canvas.drawArc(ringBox, -90f, 360f * face.fraction, false, arc)

    // Lighter than the ring, so a dark routine colour stays readable; a taller line for room
    titlePaint.color = lighten(face.ringColor)
    val lines = buildList {
      add(Line(face.title.uppercase(), titlePaint, 15f, SIZE_DP - 30))
      add(Line(face.clock, clockPaint, 18f, SIZE_DP - 12))
      add(Line(face.sub, subPaint, 12f, SIZE_DP - 28))
      face.set?.let { add(Line(it, setPaint, 12f, SIZE_DP - 28)) }
    }
    var top = cy - lines.sumOf { it.heightDp.toDouble() }.toFloat() * dp / 2
    for (line in lines) {
      val h = line.heightDp * dp
      val fm = line.paint.fontMetrics
      val baseline = top + h / 2 - (fm.ascent + fm.descent) / 2
      val shown = TextUtils.ellipsize(line.text, android.text.TextPaint(line.paint), line.maxDp * dp, TextUtils.TruncateAt.END)
      canvas.drawText(shown.toString(), cx, baseline, line.paint)
      top += h
    }

    if (face.stale) {
      // Sits over the top-right edge, as in the app: 20 dp with a 2 dp dark rim
      val bx = pad + size + 2 * dp - 10 * dp
      val by = pad - 2 * dp + 10 * dp
      badgePaint.color = BADGE_EDGE
      canvas.drawCircle(bx, by, 10 * dp, badgePaint)
      badgePaint.color = BADGE_ORANGE
      canvas.drawCircle(bx, by, 8 * dp, badgePaint)
      val fm = bangPaint.fontMetrics
      canvas.drawText("!", bx, by - (fm.ascent + fm.descent) / 2, bangPaint)
    }
  }

  private data class Line(val text: String, val paint: Paint, val heightDp: Float, val maxDp: Float)

  private fun lighten(color: Int, amount: Float = 0.45f): Int {
    fun mix(c: Int) = (c + (255 - c) * amount).toInt()
    return Color.rgb(mix(Color.red(color)), mix(Color.green(color)), mix(Color.blue(color)))
  }

  private fun withAlpha(color: Int, alpha: Float) =
    Color.argb((alpha * 255).toInt(), Color.red(color), Color.green(color), Color.blue(color))

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        settle?.cancel()
        downX = event.rawX
        downY = event.rawY
        startX = params.x
        startY = params.y
        dragging = false
      }
      MotionEvent.ACTION_MOVE -> {
        val dx = event.rawX - downX
        val dy = event.rawY - downY
        if (!dragging && hypot(dx, dy) > slop) dragging = true
        if (dragging) {
          params.x = startX + dx.toInt()
          params.y = startY + dy.toInt()
          wm.updateViewLayout(this, params)
        }
      }
      MotionEvent.ACTION_UP -> if (dragging) snap() else performClick()
      MotionEvent.ACTION_CANCEL -> if (dragging) snap()
    }
    return true
  }

  override fun performClick(): Boolean {
    super.performClick()
    BubbleStore.state?.let { onTap(it.url) }
    return true
  }

  // --- Where it sits. Positions are of the circle's top-left; the window adds `pad` around it.

  private data class Bounds(val width: Int, val height: Int, val top: Int, val bottom: Int)

  private fun bounds(): Bounds {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val metrics = wm.currentWindowMetrics
      val insets = metrics.windowInsets.getInsetsIgnoringVisibility(
        WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout()
      )
      return Bounds(metrics.bounds.width(), metrics.bounds.height(), insets.top, insets.bottom)
    }
    val m = resources.displayMetrics
    return Bounds(m.widthPixels, m.heightPixels, (24 * dp).toInt(), (48 * dp).toInt())
  }

  private fun clampY(y: Float, b: Bounds): Float {
    val min = b.top + margin
    val max = b.height - b.bottom - margin - size
    return y.coerceIn(min, maxOf(min, max))
  }

  private fun sideX(left: Boolean, b: Bounds) = if (left) margin else b.width - margin - size

  private fun placeAtSaved() {
    val b = bounds()
    val left = prefs.getString("side", "right") == "left"
    // The right edge two thirds down until it has been moved
    val y = clampY(prefs.getFloat("y", b.height * 0.66f), b)
    params.x = (sideX(left, b) - pad).toInt()
    params.y = (y - pad).toInt()
  }

  private fun snap() {
    val b = bounds()
    val left = params.x + pad + size / 2 < b.width / 2
    val y = clampY(params.y + pad, b)
    prefs.edit().putString("side", if (left) "left" else "right").putFloat("y", y).apply()
    val fromX = params.x
    val fromY = params.y
    val toX = (sideX(left, b) - pad).toInt()
    val toY = (y - pad).toInt()
    settle = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = if (ValueAnimator.areAnimatorsEnabled()) 220 else 0
      interpolator = DecelerateInterpolator()
      addUpdateListener {
        if (!isAttachedToWindow) return@addUpdateListener
        val t = it.animatedValue as Float
        params.x = (fromX + (toX - fromX) * t).toInt()
        params.y = (fromY + (toY - fromY) * t).toInt()
        wm.updateViewLayout(this@BubbleView, params)
      }
      start()
    }
  }
}
