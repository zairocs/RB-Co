package com.offlineledger

import android.content.ClipData
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.uimanager.UIManagerHelper
import java.io.File
import kotlin.concurrent.thread

/** Draws a view on screen into a PNG and opens the Android share sheet with it. */
class ReceiptShareModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "ReceiptShareModule"

  @ReactMethod
  fun shareView(viewTag: Double, fileName: String, title: String, promise: Promise) {
    UiThreadUtil.runOnUiThread {
      try {
        val tag = viewTag.toInt()
        val view =
            UIManagerHelper.getUIManagerForReactTag(reactApplicationContext, tag)?.resolveView(tag)
        if (view == null || view.width == 0 || view.height == 0) {
          promise.reject("SHARE_FAILED", "The receipt is not ready yet. Please try again.")
          return@runOnUiThread
        }

        // Always export at about the same width, so it stays sharp on low-density phones
        val scale = (EXPORT_WIDTH / view.width).coerceIn(1f, 3f)
        val bitmap =
            Bitmap.createBitmap(
                (view.width * scale).toInt(),
                (view.height * scale).toInt(),
                Bitmap.Config.ARGB_8888,
            )
        Canvas(bitmap).apply {
          drawColor(Color.WHITE)
          scale(scale, scale)
          view.draw(this)
        }

        thread { writeAndShare(bitmap, fileName, title, promise) }
      } catch (e: Exception) {
        promise.reject("SHARE_FAILED", e.message, e)
      }
    }
  }

  private fun writeAndShare(bitmap: Bitmap, fileName: String, title: String, promise: Promise) {
    try {
      val context = reactApplicationContext
      val dir = File(context.cacheDir, "receipts").apply { mkdirs() }
      // Earlier images may still be uploading in another app, so only clear old ones
      val cutoff = System.currentTimeMillis() - ONE_DAY_MS
      dir.listFiles()?.filter { it.lastModified() < cutoff }?.forEach { it.delete() }

      val safeName = fileName.replace(Regex("[^A-Za-z0-9_-]"), "_")
      val file = File(dir, "$safeName.png")
      file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
      bitmap.recycle()

      val uri = FileProvider.getUriForFile(context, "${context.packageName}.receipts", file)
      val send =
          Intent(Intent.ACTION_SEND).apply {
            type = "image/png"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_TITLE, title)
            clipData = ClipData.newRawUri(title, uri) // Shows the picture in the share sheet
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          }
      val chooser =
          Intent.createChooser(send, title).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)

      UiThreadUtil.runOnUiThread {
        try {
          val activity = context.currentActivity
          if (activity != null) activity.startActivity(chooser)
          else context.startActivity(chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
          promise.resolve(true)
        } catch (e: Exception) {
          promise.reject("SHARE_FAILED", e.message, e)
        }
      }
    } catch (e: Exception) {
      promise.reject("SHARE_FAILED", e.message, e)
    }
  }

  private companion object {
    const val EXPORT_WIDTH = 1440f
    const val ONE_DAY_MS = 24 * 60 * 60 * 1000L
  }
}
