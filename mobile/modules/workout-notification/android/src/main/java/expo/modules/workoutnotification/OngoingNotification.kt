package expo.modules.workoutnotification

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat

/** The ongoing workout notification, shared by the module and the bubble service. */
internal object OngoingNotification {
  const val ID = 4711
  private const val CHANNEL_ID = "workout-ongoing"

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

  private fun builder(ctx: Context): NotificationCompat.Builder {
    ensureChannel(ctx)
    return NotificationCompat.Builder(ctx, CHANNEL_ID)
      .setSmallIcon(ctx.applicationInfo.icon)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
  }

  /** `whenMs` null shows no clock, e.g. while the workout is paused. */
  fun build(ctx: Context, title: String, text: String, whenMs: Long?, countDown: Boolean, url: String): Notification {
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
    val b = builder(ctx)
      .setContentTitle(title)
      .setContentText(text)
      .setContentIntent(tap)
    if (whenMs == null) return b.setShowWhen(false).setUsesChronometer(false).build()
    return b
      .setShowWhen(true)
      .setWhen(whenMs)
      .setUsesChronometer(true)
      .setChronometerCountDown(countDown)
      .build()
  }

  /** Only until the app posts the real one; the service must show something right away. */
  fun fallback(ctx: Context): Notification = builder(ctx)
    .setContentTitle("Workout in progress")
    .build()
}
