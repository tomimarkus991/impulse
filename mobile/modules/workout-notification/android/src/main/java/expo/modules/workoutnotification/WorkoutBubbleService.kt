package expo.modules.workoutnotification

import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner

private const val TAG = "WorkoutBubble"

/**
 * Keeps the workout bubble over other apps while a workout runs. It runs in the foreground under
 * the existing ongoing workout notification (no second one), so Android keeps it alive. The
 * bubble shows while the app is in the background and hides as soon as the app is back.
 */
class WorkoutBubbleService : Service() {
  private var bubble: BubbleView? = null

  // Whether any of the app's screens is visible
  private val appVisibility = object : DefaultLifecycleObserver {
    override fun onStart(owner: LifecycleOwner) = hide()
    override fun onStop(owner: LifecycleOwner) = show()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    BubbleStore.serviceRunning = true
    BubbleStore.removeNotification = false
    BubbleStore.stopRequested = false
    BubbleStore.onChange = { bubble?.refresh() }
    ProcessLifecycleOwner.get().lifecycle.addObserver(appVisibility)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val notification = BubbleStore.notification ?: OngoingNotification.fallback(this)
    try {
      ServiceCompat.startForeground(
        this,
        OngoingNotification.ID,
        notification,
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
          ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
        } else {
          0
        },
      )
    } catch (e: Exception) {
      Log.w(TAG, "Couldn't run in the foreground", e)
      stopSelf()
      return START_NOT_STICKY
    }
    if (!ProcessLifecycleOwner.get().lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) show()
    // The app starts it again with the current workout when it opens
    return START_NOT_STICKY
  }

  private fun show() {
    if (BubbleStore.state == null || !Settings.canDrawOverlays(this)) return
    val view = bubble ?: BubbleView(this, ::open).also { bubble = it }
    try {
      view.show()
      view.refresh()
    } catch (e: Exception) {
      Log.w(TAG, "Couldn't show the bubble", e)
    }
  }

  private fun hide() {
    bubble?.hide()
  }

  private fun open(url: String) {
    hide()
    try {
      startActivity(
        Intent(Intent.ACTION_VIEW, Uri.parse(url))
          .setPackage(packageName)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      )
    } catch (e: Exception) {
      Log.w(TAG, "Couldn't open the workout", e)
    }
  }

  override fun onDestroy() {
    ProcessLifecycleOwner.get().lifecycle.removeObserver(appVisibility)
    hide()
    bubble = null
    BubbleStore.onChange = null
    BubbleStore.serviceRunning = false
    // Bubble turned off mid-workout: the notification stays. Workout over: it goes too.
    ServiceCompat.stopForeground(
      this,
      if (BubbleStore.removeNotification) {
        ServiceCompat.STOP_FOREGROUND_REMOVE
      } else {
        ServiceCompat.STOP_FOREGROUND_DETACH
      },
    )
    super.onDestroy()
  }
}
