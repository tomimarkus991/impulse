package expo.modules.workoutnotification

import android.app.Notification
import kotlin.math.ceil

/** What the floating bubble shows; the app sends a new one whenever any of it changes. */
data class BubbleState(
  val title: String,
  val color: Int,
  val startedAtMs: Long,
  /** Sets done over planned, 0–1, for the ring while training */
  val setsRatio: Float,
  /** 0 when not resting */
  val restEndsAtMs: Long,
  val restTotalSec: Int,
  /** "next Chin-up" */
  val restNext: String,
  /** "set 3" */
  val restSet: String,
  val url: String,
)

/** One frame of the bubble at `nowMs`: the bubble ticks this itself, so it never waits on the app. */
data class BubbleFace(
  val ringColor: Int,
  val fraction: Float,
  val resting: Boolean,
  val stale: Boolean,
  val title: String,
  val clock: String,
  val sub: String,
  val set: String?,
)

const val REST_GREEN = 0xFF30D158.toInt()
const val STALE_GREY = 0xFF636366.toInt()

/** A workout still running this long after it started is probably forgotten (grey ring, "!"). */
private const val UNFINISHED_AFTER_MS = 6L * 60 * 60 * 1000

/** "0:42", "12:04", "1:02:09", the same as the app's formatClock. */
fun formatClock(ms: Long): String {
  val total = maxOf(0L, ms / 1000)
  val h = total / 3600
  val m = (total % 3600) / 60
  val s = total % 60
  return if (h > 0) "%d:%02d:%02d".format(h, m, s) else "%d:%02d".format(m, s)
}

fun faceFor(state: BubbleState, nowMs: Long): BubbleFace {
  val left = maxOf(0L, ceil((state.restEndsAtMs - nowMs) / 1000.0).toLong())
  val resting = state.restEndsAtMs > 0 && left > 0
  val stale = nowMs - state.startedAtMs >= UNFINISHED_AFTER_MS
  val fraction = when {
    !resting -> state.setsRatio
    state.restTotalSec > 0 -> minOf(1f, left.toFloat() / state.restTotalSec)
    else -> 1f
  }
  return BubbleFace(
    ringColor = if (stale) STALE_GREY else if (resting) REST_GREEN else state.color,
    fraction = fraction.coerceIn(0f, 1f),
    resting = resting,
    stale = stale,
    title = if (resting) "Rest" else state.title,
    clock = if (resting) formatClock(left * 1000) else formatClock(nowMs - state.startedAtMs),
    sub = if (resting) state.restNext else "still going",
    set = if (resting) state.restSet.ifEmpty { null } else null,
  )
}

/** Shared between the module (JS thread) and the service (main thread). */
internal object BubbleStore {
  @Volatile var state: BubbleState? = null

  /** The service's redraw hook, called on the main thread */
  var onChange: (() -> Unit)? = null

  /** The ongoing notification as last built, so the service can run under it */
  @Volatile var notification: Notification? = null

  @Volatile var serviceRunning = false

  /** Asked to stop but not gone yet: a new update must start a fresh service, not use this one */
  @Volatile var stopRequested = false

  /** Set when the workout ended: the service takes the notification away with it */
  @Volatile var removeNotification = false
}
