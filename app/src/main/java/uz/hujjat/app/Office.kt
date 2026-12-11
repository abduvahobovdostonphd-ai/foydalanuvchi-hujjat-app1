package uz.hujjat.app

import android.annotation.SuppressLint
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView

/** WebView -> Kotlin xabarlari (asosiy oqimga o'tkaziladi). */
class JsBridge(private val onMsg: (String, String) -> Unit) {
    private val h = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun post(type: String, data: String) {
        h.post { onMsg(type, data) }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun HtmlView(html: String, bridge: JsBridge, modifier: Modifier, overview: Boolean = true, resolver: ((String) -> ByteArray?)? = null, zoomable: Boolean = true, onWeb: (WebView) -> Unit) {
    AndroidView(
        modifier = modifier,
        factory = { ctx ->
            WebView(ctx).apply {
                settings.javaScriptEnabled = true
                settings.builtInZoomControls = zoomable
                settings.displayZoomControls = false
                settings.setSupportZoom(zoomable)
                settings.useWideViewPort = true
                settings.loadWithOverviewMode = overview
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                if (Build.VERSION.SDK_INT >= 29) isForceDarkAllowed = false
                setBackgroundColor(0xFFD6D9DE.toInt())
                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                        val u = request?.url ?: return null
                        if (u.host == "doc.local" && (u.path ?: "").startsWith("/fonts/")) {
                            return try {
                                val st = ctx.assets.open("fonts/" + u.lastPathSegment)
                                WebResourceResponse("font/ttf", null, 200, "OK", mapOf("Access-Control-Allow-Origin" to "*", "Cache-Control" to "max-age=86400"), st)
                            } catch (e: Exception) { null }
                        }
                        if (u.host == "doc.local" && (u.path ?: "").startsWith("/pdfjs/")) {
                            val rel = (u.path ?: "").removePrefix("/")
                            return try {
                                val st = ctx.assets.open(rel)
                                val mime = when (rel.substringAfterLast('.', "").lowercase()) {
                                    "js", "mjs" -> "text/javascript"; "wasm" -> "application/wasm"; "icc" -> "application/octet-stream"
                                    else -> "application/octet-stream"
                                }
                                WebResourceResponse(mime, null, 200, "OK", mapOf("Access-Control-Allow-Origin" to "*", "Cache-Control" to "max-age=86400"), st)
                            } catch (e: Exception) {
                                WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
                            }
                        }
                        if (resolver != null && u.host == "doc.local" && (u.path ?: "").startsWith("/m/")) {
                            val name = android.net.Uri.decode((u.encodedPath ?: "").removePrefix("/m/"))
                            val data = try { resolver(name) } catch (e: Exception) { null }
                            if (data != null) {
                                val mime = when (name.substringAfterLast('.', "").lowercase()) {
                                    "png" -> "image/png"; "jpg", "jpeg" -> "image/jpeg"; "gif" -> "image/gif"; "svg" -> "image/svg+xml"
                                    "webp" -> "image/webp"; "bmp" -> "image/bmp"; else -> "application/octet-stream"
                                }
                                return WebResourceResponse(mime, null, 200, "OK", mapOf("Access-Control-Allow-Origin" to "*"), java.io.ByteArrayInputStream(data))
                            }
                            return WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
                        }
                        return null
                    }
                }
                addJavascriptInterface(bridge, "Android")
                loadDataWithBaseURL("https://doc.local/", html, "text/html", "utf-8", null)
                onWeb(this)
            }
        },
        onRelease = { it.destroy() }
    )
}

// ------------------------------------------------------------------ Ribbon

@Composable
fun RTab(label: String, selected: Boolean, onClick: () -> Unit) {
    Box(
        Modifier.clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 9.dp)
    ) {
        Text(
            label, fontSize = 13.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
            color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
        )
    }
}

@Composable
fun RBtn(label: String, active: Boolean = false, bold: Boolean = false, color: Color? = null, onClick: () -> Unit) {
    Box(
        Modifier
            .heightIn(min = 40.dp)
            .widthIn(min = 40.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(if (active) MaterialTheme.colorScheme.primary.copy(alpha = 0.18f) else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            label, fontSize = 15.sp,
            fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal,
            color = color ?: MaterialTheme.colorScheme.onSurface
        )
    }
}

@Composable
fun RMenu(label: String, items: List<String>, onPick: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        RBtn("$label ▾") { open = true }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            items.forEach { it0 ->
                DropdownMenuItem(text = { Text(it0) }, onClick = { open = false; onPick(it0) })
            }
        }
    }
}

@Composable
fun RSep() {
    Box(Modifier.padding(horizontal = 4.dp).size(1.dp, 24.dp).background(MaterialTheme.colorScheme.outline.copy(alpha = 0.4f)))
}

@Composable
fun Ribbon(tabs: List<String>, tab: Int, onTab: (Int) -> Unit, content: @Composable () -> Unit) {
    Surface(tonalElevation = 2.dp, color = MaterialTheme.colorScheme.surface) {
        Column(Modifier.fillMaxWidth()) {
            Row(Modifier.horizontalScroll(rememberScrollState())) {
                tabs.forEachIndexed { i, t -> RTab(t, i == tab) { onTab(i) } }
            }
            Row(
                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 6.dp, vertical = 2.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.dp)
            ) { content() }
        }
    }
}

private val PALETTE = listOf(
    "000000", "434343", "7F7F7F", "BFBFBF", "FFFFFF", "C00000", "FF0000", "FFC000", "FFFF00", "92D050",
    "00B050", "00B0F0", "0070C0", "002060", "7030A0", "ED7D31", "A5A5A5", "5B9BD5", "70AD47", "FFD966"
)

@Composable
fun ColorDialog(title: String, onPick: (String) -> Unit, onNone: (() -> Unit)? = null, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                PALETTE.chunked(5).forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        row.forEach { hex ->
                            Box(
                                Modifier.size(40.dp).clip(RoundedCornerShape(8.dp))
                                    .background(Color(0xFF000000 or hex.toLong(16)))
                                    .border(1.dp, Color.Gray, RoundedCornerShape(8.dp))
                                    .clickable { onPick("#$hex") }
                            )
                        }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Bekor qilish") } },
        dismissButton = { if (onNone != null) TextButton(onClick = onNone) { Text("Rangsiz") } }
    )
}
