package com.offlineledger

import android.os.Build
import android.view.HapticFeedbackConstants
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil

/**
 * Plays the system haptic effects. Uses View.performHapticFeedback, so it needs no VIBRATE
 * permission and respects the user's touch-feedback setting.
 */
class HapticsModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "HapticsModule"

  @ReactMethod
  fun perform(type: String) {
    UiThreadUtil.runOnUiThread {
      val view = reactApplicationContext.currentActivity?.window?.decorView
      view?.performHapticFeedback(effectFor(type))
    }
  }

  private fun effectFor(type: String): Int {
    val hasConfirmEffects = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
    return when (type) {
      "selection" -> HapticFeedbackConstants.CLOCK_TICK
      "press" -> HapticFeedbackConstants.LONG_PRESS
      "success" ->
          if (hasConfirmEffects) HapticFeedbackConstants.CONFIRM
          else HapticFeedbackConstants.VIRTUAL_KEY
      "error" ->
          if (hasConfirmEffects) HapticFeedbackConstants.REJECT
          else HapticFeedbackConstants.LONG_PRESS
      else -> HapticFeedbackConstants.VIRTUAL_KEY
    }
  }
}
