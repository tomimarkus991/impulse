package expo.modules.workoutnotification

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CHANNEL_ID = "workout-ongoing"
private const val NOTIFICATION_ID = 4711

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

    Function("hide") {
      cancelSwitchBack()
      NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
    }
  }

  private fun cancelSwitchBack() {
    backToWorkout?.let { handler.removeCallbacks(it) }
    backToWorkout = null
  }

  private fun ensureChannel(ctx: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    // Low importance: shown in the shade and on the lock screen, but never makes a sound
    val channel = NotificationChannel(CHANNEL_ID, "Workout in progress", NotificationManager.IMPORTANCE_LOW).apply {
      setShowBadge(false)
      setSound(null, null)
      enableVibration(false)
    }
    ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
  }

  private fun post(title: String, text: String, whenMs: Long, countDown: Boolean, url: String) {
    val ctx = context
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) {
      return
    }
    ensureChannel(ctx)

    // Tapping opens the workout through the app's own deep link
    val open = Intent(Intent.ACTION_VIEW, Uri.parse(url))
      .setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val tap = PendingIntent.getActivity(
      ctx,
      0,
      open,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val notification = NotificationCompat.Builder(ctx, CHANNEL_ID)
      .setSmallIcon(ctx.applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(text)
      .setContentIntent(tap)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setShowWhen(true)
      .setWhen(whenMs)
      .setUsesChronometer(true)
      .setChronometerCountDown(countDown)
      .build()

    NotificationManagerCompat.from(ctx).notify(NOTIFICATION_ID, notification)
  }
}
