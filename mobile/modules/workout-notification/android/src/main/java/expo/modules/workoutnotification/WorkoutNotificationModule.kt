package expo.modules.workoutnotification

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

private val DEFAULT_COLOR = 0xFF0A84FF.toInt()

/** The bubble's content, sent from the app as one object. */
class BubbleRecord : Record {
  @Field val title: String = "Workout"
  @Field val color: String = "#0A84FF"
  @Field val startedAtMs: Double = 0.0
  @Field val setsRatio: Double = 0.0
  @Field val restEndsAtMs: Double = 0.0
  @Field val restTotalSec: Double = 0.0
  @Field val restNext: String = ""
  @Field val restSet: String = ""
  @Field val url: String = ""
}

/**
 * The running workout as an ongoing notification. Android's own chronometer ticks the clock, so
 * it keeps counting while the app sleeps: up from the start while training, down to the end
 * while resting. When a rest runs out it switches back to the workout clock by itself.
 */
class WorkoutNotificationModule : Module() {
  private val handler = Handler(Looper.getMainLooper())
  private var backToWorkout: Runnable? = null

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("WorkoutNotification")

    Function("showWorkout") { title: String, startedAtMs: Double, url: String ->
      cancelSwitchBack()
      post(title, "Workout in progress", startedAtMs.toLong(), countDown = false, url = url)
    }

    // A paused workout: the time trained so far as plain text, with no clock ticking on
    Function("showPaused") { title: String, text: String, url: String ->
      cancelSwitchBack()
      post(title, text, null, countDown = false, url = url)
    }

    Function("showRest") { title: String, body: String, endsAtMs: Double, startedAtMs: Double, url: String ->
      cancelSwitchBack()
      val endsAt = endsAtMs.toLong()
      post("Rest · $title", body, endsAt, countDown = true, url = url)
      // A countdown chronometer would carry on below zero, so put the workout clock back at 0
      val switchBack = Runnable {
        backToWorkout = null
        post(title, "Workout in progress", startedAtMs.toLong(), countDown = false, url = url)
      }
      backToWorkout = switchBack
      handler.postDelayed(switchBack, maxOf(0L, endsAt - System.currentTimeMillis()))
    }

    Function("scheduleRestSound") { atMs: Double ->
      RestSoundReceiver.schedule(context, atMs.toLong())
    }

    Function("cancelRestSound") {
      RestSoundReceiver.cancel(context)
    }

    // The rest beeps play on the media volume (USAGE_MEDIA): at 0 they're silent
    Function("mediaVolume") {
      context.getSystemService(AudioManager::class.java)
        .getStreamVolume(AudioManager.STREAM_MUSIC)
    }

    Function("hide") {
      cancelSwitchBack()
      BubbleStore.state = null
      if (BubbleStore.serviceRunning) {
        // A running service holds the notification; it removes it as it stops
        BubbleStore.removeNotification = true
        BubbleStore.stopRequested = true
        context.stopService(Intent(context, WorkoutBubbleService::class.java))
      }
      NotificationManagerCompat.from(context).cancel(OngoingNotification.ID)
    }

    Function("canDrawOverlays") {
      Settings.canDrawOverlays(context)
    }

    Function("openOverlaySettings") {
      val ctx = context
      ctx.startActivity(
        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${ctx.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }

    Function("setBubble") { s: BubbleRecord ->
      BubbleStore.state = BubbleState(
        title = s.title,
        color = try { Color.parseColor(s.color) } catch (e: IllegalArgumentException) { DEFAULT_COLOR },
        startedAtMs = s.startedAtMs.toLong(),
        setsRatio = s.setsRatio.toFloat(),
        restEndsAtMs = s.restEndsAtMs.toLong(),
        restTotalSec = s.restTotalSec.toInt(),
        restNext = s.restNext,
        restSet = s.restSet,
        url = s.url,
      )
      if (BubbleStore.serviceRunning && !BubbleStore.stopRequested) {
        handler.post { BubbleStore.onChange?.invoke() }
      } else {
        startBubbleService()
      }
    }

    Function("stopBubble") {
      BubbleStore.state = null
      if (BubbleStore.serviceRunning) {
        BubbleStore.stopRequested = true
        context.stopService(Intent(context, WorkoutBubbleService::class.java))
      }
    }
  }

  private fun cancelSwitchBack() {
    backToWorkout?.let { handler.removeCallbacks(it) }
    backToWorkout = null
  }

  private fun post(title: String, text: String, whenMs: Long?, countDown: Boolean, url: String) {
    val ctx = context
    val notification = OngoingNotification.build(ctx, title, text, whenMs, countDown, url)
    // Kept even without permission to show it: the bubble service still needs one to run under
    BubbleStore.notification = notification
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) {
      return
    }
    NotificationManagerCompat.from(ctx).notify(OngoingNotification.ID, notification)
  }

  private fun startBubbleService() {
    val ctx = context
    if (!Settings.canDrawOverlays(ctx)) return
    try {
      ContextCompat.startForegroundService(ctx, Intent(ctx, WorkoutBubbleService::class.java))
    } catch (e: Exception) {
      // Only allowed while the app is open; it tries again on the next update from the app
      Log.w("WorkoutBubble", "Couldn't start the bubble", e)
    }
  }
}
