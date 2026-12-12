package uz.hujjat.app

import android.webkit.WebView
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File

object ScanIo {
    fun html(): String =
        "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no\">" +
            "<style>" + Assets.text("scan.css") + "</style></head><body>" + Assets.text("scan_body.html") +
            "<script src=\"/pdfjs/pdf-lib.min.js\"></script><script>" + Assets.text("scan.js") + "</script></body></html>"
}

@Composable
fun ScannerScreen(onBack: () -> Unit, save: SaveFn, toast: (String) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var web by remember { mutableStateOf<WebView?>(null) }
    var count by remember { mutableStateOf(0) }
    val photo = remember { File(ctx.cacheDir, "scan/scan.jpg").also { it.parentFile?.mkdirs() } }

    fun feed(read: () -> ByteArray?) {
        scope.launch {
            try {
                val url = withContext(Dispatchers.IO) {
                    val raw = read() ?: throw IllegalStateException("Rasm o'qilmadi")
                    val o = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    android.graphics.BitmapFactory.decodeByteArray(raw, 0, raw.size, o)
                    var ss = 1
                    while (o.outWidth / ss > 3000 || o.outHeight / ss > 3000) ss *= 2
                    var bmp = android.graphics.BitmapFactory.decodeByteArray(raw, 0, raw.size, android.graphics.BitmapFactory.Options().apply { inSampleSize = ss })
                        ?: throw IllegalStateException("Rasm formati noto'g'ri")
                    // EXIF burilishini hisobga olish
                    val rot = try {
                        when (android.media.ExifInterface(java.io.ByteArrayInputStream(raw))
                            .getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION, 1)) {
                            6 -> 90f; 3 -> 180f; 8 -> 270f; else -> 0f
                        }
                    } catch (_: Throwable) { 0f }
                    if (rot != 0f) {
                        val m = android.graphics.Matrix().apply { postRotate(rot) }
                        bmp = android.graphics.Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, m, true)
                    }
                    val bo = java.io.ByteArrayOutputStream()
                    bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 92, bo)
                    "data:image/jpeg;base64," + android.util.Base64.encodeToString(bo.toByteArray(), android.util.Base64.NO_WRAP)
                }
                web?.evaluateJavascript("addPage('$url')", null)
            } catch (e: Throwable) { toast("Rasm qo'shilmadi: ${e.message}") }
        }
    }

    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        if (ok) feed { photo.readBytes() }
    }
    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { list ->
        list.forEach { u -> feed { ctx.contentResolver.openInputStream(u)?.use { it.readBytes() } } }
    }
    fun launchCamera() {
        photo.parentFile?.mkdirs()
        camera.launch(FileProvider.getUriForFile(ctx, Share.AUTHORITY, photo))
    }

    val bridge = remember {
        JsBridge { type, data ->
            when (type) {
                "camera", "add" -> if (type == "camera") launchCamera() else launchCamera()
                "gallery" -> gallery.launch("image/*")
                "count" -> count = data.toIntOrNull() ?: 0
                "toast" -> toast(data)
                "error" -> toast(data)
                "pdf" -> try {
                    val o = JSONObject(data)
                    val bytes = android.util.Base64.decode(o.getString("b64"), android.util.Base64.DEFAULT)
                    if (o.getString("mode") == "share") Share.sendBytes(ctx, bytes, "Skan.pdf")
                    else save("pdf", "Skan_${System.currentTimeMillis() / 1000}.pdf", bytes)
                } catch (e: Exception) { toast("Saqlab bo'lmadi: ${e.message}") }
            }
        }
    }
    BackHandler(enabled = true) { onBack() }

    Column(Modifier.fillMaxSize()) {
        Surface(tonalElevation = 3.dp) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = onBack) { Text("←") }
                Text("Skaner" + if (count > 0) "  ·  $count bet" else "", modifier = Modifier.weight(1f))
                TextButton(enabled = count > 0, onClick = { web?.evaluateJavascript("exportScan('share')", null) }) { Text("Yuborish") }
                TextButton(enabled = count > 0, onClick = { web?.evaluateJavascript("exportScan('save')", null) }) { Text("PDF saqlash") }
            }
        }
        HtmlView(ScanIo.html(), bridge, Modifier.fillMaxSize(), overview = false, zoomable = false) { web = it }
    }
}
