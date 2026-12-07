package uz.hujjat.app

import android.webkit.WebView
import androidx.activity.compose.BackHandler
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

object PptxIo {
    fun html(pkg: Map<String, ByteArray>): String {
        val parts = org.json.JSONObject()
        for ((k, v) in pkg) {
            if (k.startsWith("ppt/") && (k.endsWith(".xml") || k.endsWith(".rels")) && v.size < 8_000_000)
                parts.put(k, String(v, Charsets.UTF_8))
        }
        val data = org.json.JSONObject().put("parts", parts).toString().replace("</", "<\\/")
        val body = "<div id=\"list\"></div><div id=\"pv\"><div id=\"pbox\"></div><div id=\"pcount\"></div>" +
            "<div id=\"pclose\">✕</div><div id=\"pnbtn\">Izoh</div><div id=\"pnotes\"></div></div>"
        return "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1\">" +
            "<style>" + Assets.text("pptx.css") + "</style></head><body>" + body +
            "<script>window.XDATA=" + data + ";</script><script>" + Assets.text("pptx.js") + "</script></body></html>"
    }
}

@Composable
fun PptxScreen(doc: Loaded, c: Content.Pptx, onBack: () -> Unit, toast: (String) -> Unit) {
    val ctx = LocalContext.current
    var web by remember { mutableStateOf<WebView?>(null) }
    var count by remember { mutableStateOf(0) }
    var cur by remember { mutableStateOf(0) }
    var presenting by remember { mutableStateOf(false) }

    val bridge = remember {
        JsBridge { type, data ->
            when (type) {
                "ready" -> count = data.toIntOrNull() ?: 0
                "slide" -> cur = data.toIntOrNull() ?: 0
                "present" -> presenting = data == "1"
                "error" -> toast("Taqdimotni ochishda xatolik: $data")
                "link" -> try {
                    if (data.startsWith("http://") || data.startsWith("https://")) {
                        val i = android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(data))
                            .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
                        ctx.startActivity(i)
                    }
                } catch (_: Exception) {}
            }
        }
    }
    val resolver = remember { { name: String -> c.media[name] } }

    BackHandler(enabled = presenting) {
        web?.evaluateJavascript("closePresent()", null)
        presenting = false
    }

    Column(Modifier.fillMaxSize()) {
        Surface(tonalElevation = 3.dp) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextButton(onClick = onBack) { Text("←") }
                Text(
                    doc.name + if (count > 0) "  ·  $count slayd" else "",
                    modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis
                )
                TextButton(onClick = {
                    web?.evaluateJavascript("present(${cur})", null); presenting = true
                }) { Text("Taqdimot") }
                TextButton(onClick = { web?.evaluateJavascript("toggleNotes()", null) }) { Text("Izoh") }
                TextButton(onClick = {
                    if (doc.uri != null) Share.send(ctx, doc.uri, doc.name)
                    else Share.sendBytes(ctx, c.bytes, doc.name)
                }) { Text("Yuborish") }
            }
        }
        HtmlView(c.html, bridge, Modifier.fillMaxSize(), overview = false, resolver = resolver) { web = it }
    }
}
