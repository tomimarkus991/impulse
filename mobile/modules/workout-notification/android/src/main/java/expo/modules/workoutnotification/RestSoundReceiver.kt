package expo.modules.workoutnotification

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.util.Log

private const val TAG = "RestSound"
private const val REQUEST_CODE = 4712
private const val SOUND = "rest_countdown"

private val ATTRIBUTES: AudioAttributes = AudioAttributes.Builder()
  .setUsage(AudioAttributes.USAGE_MEDIA)
  .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
  .build()

/**
 * Plays the rest countdown beeps at an exact time, also with the app in the background: an exact
 * alarm wakes this receiver, which plays the sound on the media volume (ducking music), the
 * same as the beeps inside the app. Notification sounds aren't used for this, because phones
 * may skip them (notification volume at 0, or the system just doesn't play them).
 */
class RestSoundReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val pending = goAsync()
    val audio = context.getSystemService(AudioManager::class.java)
    val focus = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
        .setAudioAttributes(ATTRIBUTES)
        .build()
    } else {
      null
    }
    val done = {
      focus?.let { audio.abandonAudioFocusRequest(it) }
      pending.finish()
    }
    try {
      val id = context.resources.getIdentifier(SOUND, "raw", context.packageName)
      if (id == 0) {
        Log.w(TAG, "No raw/$SOUND in this build")
        done()
        return
      }
      focus?.let { audio.requestAudioFocus(it) }
      MediaPlayer().apply {
        setAudioAttributes(ATTRIBUTES)
        setDataSource(context, Uri.parse("android.resource://${context.packageName}/$id"))
        setOnCompletionListener {
          it.release()
          done()
        }
        setOnErrorListener { player, what, extra ->
          Log.w(TAG, "Playback failed: $what/$extra")
          player.release()
          done()
          true
        }
        prepare()
        start()
      }
    } catch (e: Exception) {
      Log.w(TAG, "Couldn't play the rest sound", e)
      done()
    }
  }

  companion object {
    private fun intent(context: Context) = PendingIntent.getBroadcast(
      context,
      REQUEST_CODE,
      Intent(context, RestSoundReceiver::class.java),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    /** One pending sound at a time: scheduling again moves it. */
    fun schedule(context: Context, atMs: Long) {
      val alarms = context.getSystemService(AlarmManager::class.java)
      val at = maxOf(atMs, System.currentTimeMillis())
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()) {
        alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent(context))
      } else {
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent(context))
      }
    }

    fun cancel(context: Context) {
      context.getSystemService(AlarmManager::class.java).cancel(intent(context))
    }
  }
}
