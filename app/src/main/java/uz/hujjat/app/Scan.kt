package uz.hujjat.app

import android.Manifest
import android.content.pm.PackageManager
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.OrientationEventListener
import android.view.ScaleGestureDetector
import android.webkit.WebView
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.FocusMeteringAction
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.util.concurrent.TimeUnit

object ScanIo {
    fun html(): String =
        "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no\">" +
            "<style>" + Assets.text("scan.css") + "</style></head><body>" + Assets.text("scan_body.html") +
            "<script src=\"/pdfjs/pdf-lib.min.js\"></script><script>" + Assets.text("scan.js") + "</script></body></html>"
}

@Composable
private fun CameraCapture(
    shots: Int,
    onShot: (File) -> Unit,
    onDone: () -> Unit,
    onGallery: () -> Unit,
    toast: (String) -> Unit,
) {
    val ctx = LocalContext.current
    val owner = LocalLifecycleOwner.current
    var granted by remember { mutableStateOf(ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) }
    val askPerm = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted = it }
    LaunchedEffect(Unit) { if (!granted) askPerm.launch(Manifest.permission.CAMERA) }

    val previewView = remember {
        PreviewView(ctx).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FIT_CENTER
        }
    }
    val camRef = remember { arrayOfNulls<Camera>(1) }
    val icRef = remember { arrayOfNulls<ImageCapture>(1) }
    val lastTap = remember { longArrayOf(0L) }
    var zoom by remember { mutableStateOf(1f) }
    var maxZoom by remember { mutableStateOf(1f) }
    var torch by remember { mutableStateOf(false) }
    var hasFlash by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var focus by remember { mutableStateOf<Offset?>(null) }

    val sgd = remember {
        ScaleGestureDetector(ctx, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
            override fun onScale(d: ScaleGestureDetector): Boolean {
                val c = camRef[0] ?: return true
                val zs = c.cameraInfo.zoomState.value ?: return true
                val nz = (zs.zoomRatio * d.scaleFactor).coerceIn(zs.minZoomRatio, minOf(zs.maxZoomRatio, 10f))
                c.cameraControl.setZoomRatio(nz)
                zoom = nz
                return true
            }
        })
    }
    val gd = remember {
        GestureDetector(ctx, object : GestureDetector.SimpleOnGestureListener() {
            override fun onSingleTapUp(e: MotionEvent): Boolean {
                val c = camRef[0] ?: return true
                val pt = previewView.meteringPointFactory.createPoint(e.x, e.y)
                c.cameraControl.startFocusAndMetering(
                    FocusMeteringAction.Builder(pt, FocusMeteringAction.FLAG_AF or FocusMeteringAction.FLAG_AE)
                        .setAutoCancelDuration(5, TimeUnit.SECONDS).build()
                )
                lastTap[0] = System.currentTimeMillis()
                focus = Offset(e.x, e.y)
                return true
            }
        })
    }
    LaunchedEffect(focus) { if (focus != null) { delay(1200); focus = null } }

    DisposableEffect(granted) {
        var provider: ProcessCameraProvider? = null
        var listener: OrientationEventListener? = null
        if (granted) {
            val fut = ProcessCameraProvider.getInstance(ctx)
            fut.addListener({
                try {
                    val p = fut.get()
                    provider = p
                    val rs = ResolutionSelector.Builder()
                        .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
                        .setResolutionStrategy(ResolutionStrategy.HIGHEST_AVAILABLE_STRATEGY)
                        .build()
                    val prevRs = ResolutionSelector.Builder()
                        .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
                        .build()
                    val preview = Preview.Builder().setResolutionSelector(prevRs).build()
                    val ic = ImageCapture.Builder()
                        .setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY)
                        .setResolutionSelector(rs)
                        .setJpegQuality(97)
                        .build()
                    p.unbindAll()
                    val cam = p.bindToLifecycle(owner, CameraSelector.DEFAULT_BACK_CAMERA, preview, ic)
                    preview.setSurfaceProvider(previewView.surfaceProvider)
                    camRef[0] = cam
                    icRef[0] = ic
                    maxZoom = minOf(cam.cameraInfo.zoomState.value?.maxZoomRatio ?: 1f, 10f)
                    hasFlash = cam.cameraInfo.hasFlashUnit()
                    listener = object : OrientationEventListener(ctx) {
                        override fun onOrientationChanged(o: Int) {
                            if (o == OrientationEventListener.ORIENTATION_UNKNOWN) return
                            ic.targetRotation = when {
                                o in 45..134 -> android.view.Surface.ROTATION_270
                                o in 135..224 -> android.view.Surface.ROTATION_180
                                o in 225..314 -> android.view.Surface.ROTATION_90
                                else -> android.view.Surface.ROTATION_0
                            }
                        }
                    }.also { it.enable() }
                } catch (e: Throwable) {
                    toast("Kamera ochilmadi: ${e.message}")
                }
            }, ContextCompat.getMainExecutor(ctx))
        }
        onDispose {
            listener?.disable()
            try { camRef[0]?.cameraControl?.enableTorch(false) } catch (_: Throwable) {}
            try { provider?.unbindAll() } catch (_: Throwable) {}
            camRef[0] = null
            icRef[0] = null
        }
    }

    fun takeShot() {
        val ic = icRef[0] ?: return
        busy = true
        val f = File(ctx.cacheDir, "scan/cap_${System.currentTimeMillis()}.jpg").also { it.parentFile?.mkdirs() }
        val exec = ContextCompat.getMainExecutor(ctx)
        fun go() {
            ic.takePicture(ImageCapture.OutputFileOptions.Builder(f).build(), exec, object : ImageCapture.OnImageSavedCallback {
                override fun onImageSaved(r: ImageCapture.OutputFileResults) { busy = false; onShot(f) }
                override fun onError(e: ImageCaptureException) { busy = false; toast("Suratga olinmadi: ${e.message}") }
            })
        }
        val cam = camRef[0]
        if (cam != null && System.currentTimeMillis() - lastTap[0] > 5000) {
            // suratdan oldin markazga aniq fokus
            try {
                val pt = previewView.meteringPointFactory.createPoint(previewView.width / 2f, previewView.height / 2f)
                val fut = cam.cameraControl.startFocusAndMetering(
                    FocusMeteringAction.Builder(pt, FocusMeteringAction.FLAG_AF or FocusMeteringAction.FLAG_AE)
                        .setAutoCancelDuration(3, TimeUnit.SECONDS).build()
                )
                var fired = false
                fut.addListener({ if (!fired) { fired = true; go() } }, exec)
                previewView.postDelayed({ if (!fired) { fired = true; go() } }, 1800)
            } catch (_: Throwable) { go() }
        } else go()
    }

    Surface(color = Color.Black, modifier = Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = onDone, colors = ButtonDefaults.textButtonColors(contentColor = Color.White)) { Text("✕") }
                Text("%.1f×".format(zoom), color = Color.White, modifier = Modifier.weight(1f))
                if (hasFlash) {
                    TextButton(
                        onClick = { torch = !torch; camRef[0]?.cameraControl?.enableTorch(torch) },
                        colors = ButtonDefaults.textButtonColors(contentColor = if (torch) Color(0xFFFFD54F) else Color.White)
                    ) { Text(if (torch) "Chiroq: yoqilgan" else "Chiroq") }
                }
            }
            Box(Modifier.weight(1f).fillMaxWidth()) {
                if (granted) {
                    AndroidView(
                        modifier = Modifier.fillMaxSize(),
                        factory = {
                            previewView.apply {
                                setOnTouchListener { _, ev ->
                                    sgd.onTouchEvent(ev)
                                    if (!sgd.isInProgress && ev.pointerCount == 1) gd.onTouchEvent(ev)
                                    true
                                }
                            }
                        }
                    )
                    val fp = focus
                    if (fp != null) Canvas(Modifier.fillMaxSize()) {
                        drawCircle(Color.White, radius = 38f, center = fp, style = Stroke(width = 4f))
                    }
                } else {
                    Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = androidx.compose.foundation.layout.Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("Kameradan foydalanish uchun ruxsat kerak.", color = Color.White)
                        Button(onClick = { askPerm.launch(Manifest.permission.CAMERA) }, modifier = Modifier.padding(top = 12.dp)) { Text("Ruxsat berish") }
                    }
                }
                Text(
                    "Hujjatni to'liq kadrga oling · ikki barmoq bilan yaqinlashtiring · fokus uchun bosing",
                    color = Color(0xCCFFFFFF), fontSize = 12.sp,
                    modifier = Modifier.align(Alignment.BottomCenter).padding(8.dp)
                )
            }
            if (granted && maxZoom > 1.05f) {
                Slider(
                    value = zoom.coerceIn(1f, maxZoom),
                    onValueChange = { zoom = it; camRef[0]?.cameraControl?.setZoomRatio(it) },
                    valueRange = 1f..maxZoom,
                    modifier = Modifier.padding(horizontal = 24.dp)
                )
            }
            Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                    TextButton(onClick = onGallery, colors = ButtonDefaults.textButtonColors(contentColor = Color.White)) { Text("Galereya") }
                }
                Box(
                    Modifier.size(76.dp).border(4.dp, Color.White, CircleShape).padding(7.dp)
                        .background(if (busy || !granted) Color.Gray else Color.White, CircleShape)
                        .clickable(enabled = !busy && granted) { takeShot() }
                )
                Box(Modifier.weight(1f), contentAlignment = Alignment.CenterEnd) {
                    if (shots > 0) Button(onClick = onDone) { Text("Tayyor ($shots)") }
                }
            }
        }
    }
}

@Composable
fun ScannerScreen(onBack: () -> Unit, save: SaveFn, toast: (String) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var web by remember { mutableStateOf<WebView?>(null) }
    var count by remember { mutableStateOf(0) }
    var cameraOn by remember { mutableStateOf(false) }
    var shots by remember { mutableStateOf(0) }
    val store = remember { java.util.concurrent.ConcurrentHashMap<String, ByteArray>() }
    DisposableEffect(Unit) { onDispose { store.clear() } }

    // Rasmni sifatini buzmasdan veb-ko'rinishga uzatish (asl JPEG o'zgarishsiz, kerak bo'lsagina burish)
    fun feed(read: () -> ByteArray?) {
        scope.launch {
            try {
                val name = withContext(Dispatchers.IO) {
                    val raw = read() ?: throw IllegalStateException("Rasm o'qilmadi")
                    val o = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    android.graphics.BitmapFactory.decodeByteArray(raw, 0, raw.size, o)
                    if (o.outWidth <= 0) throw IllegalStateException("Rasm formati noto'g'ri")
                    val rot = try {
                        when (android.media.ExifInterface(java.io.ByteArrayInputStream(raw))
                            .getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION, 1)) {
                            6 -> 90f; 3 -> 180f; 8 -> 270f; else -> 0f
                        }
                    } catch (_: Throwable) { 0f }
                    val big = maxOf(o.outWidth, o.outHeight)
                    val isJpeg = raw.size > 2 && raw[0] == 0xFF.toByte() && raw[1] == 0xD8.toByte()
                    val out: ByteArray = if (rot == 0f && big <= 5200 && isJpeg) raw else {
                        var ss = 1
                        while (big / ss > 5200) ss *= 2
                        var bmp = android.graphics.BitmapFactory.decodeByteArray(raw, 0, raw.size, android.graphics.BitmapFactory.Options().apply { inSampleSize = ss })
                            ?: throw IllegalStateException("Rasm formati noto'g'ri")
                        if (rot != 0f) {
                            val m = android.graphics.Matrix().apply { postRotate(rot) }
                            bmp = android.graphics.Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, m, true)
                        }
                        val bo = java.io.ByteArrayOutputStream()
                        bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 96, bo)
                        bo.toByteArray()
                    }
                    val n = "scan_${System.nanoTime()}.jpg"
                    store[n] = out
                    n
                }
                web?.evaluateJavascript("addPage('/m/$name')", null)
            } catch (e: Throwable) { toast("Rasm qo'shilmadi: ${e.message}") }
        }
    }

    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { list ->
        cameraOn = false
        list.forEach { u -> feed { ctx.contentResolver.openInputStream(u)?.use { it.readBytes() } } }
    }

    val bridge = remember {
        JsBridge { type, data ->
            when (type) {
                "camera", "add" -> { shots = 0; cameraOn = true }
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
    BackHandler(enabled = true) { if (cameraOn) cameraOn = false else onBack() }

    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            Surface(tonalElevation = 3.dp) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    TextButton(onClick = onBack) { Text("←") }
                    Text("Skaner" + if (count > 0) "  ·  $count bet" else "", modifier = Modifier.weight(1f))
                    TextButton(enabled = count > 0, onClick = { web?.evaluateJavascript("exportScan('share')", null) }) { Text("Yuborish") }
                    TextButton(enabled = count > 0, onClick = { web?.evaluateJavascript("exportScan('save')", null) }) { Text("PDF saqlash") }
                }
            }
            HtmlView(ScanIo.html(), bridge, Modifier.fillMaxSize(), overview = false, resolver = { n -> store[n] }, zoomable = false) { web = it }
        }
        if (cameraOn) {
            CameraCapture(
                shots = shots,
                onShot = { f ->
                    shots += 1
                    feed { try { f.readBytes() } finally { f.delete() } }
                },
                onDone = { cameraOn = false },
                onGallery = { gallery.launch("image/*") },
                toast = toast,
            )
        }
    }
}
