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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.json.JSONTokener
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

object PptxIo {
    fun apply(orig: ByteArray, changes: String): ByteArray {
        val o = JSONObject(changes)
        val changed = o.getJSONObject("changed")
        val deleted = HashSet<String>()
        o.getJSONArray("deleted").let { a -> for (i in 0 until a.length()) deleted.add(a.getString(i)) }
        val media = o.optJSONObject("media") ?: JSONObject()
        val pkg = readPackage(orig)
        val out = LinkedHashMap<String, ByteArray>()
        val main = "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"
        for ((k, v) in pkg) {
            if (deleted.contains(k) || k.contains("vbaProject") || k == "docProps/_stub") continue
            if (k == "[Content_Types].xml") {
                var x = if (changed.has(k)) changed.getString(k) else String(v, Charsets.UTF_8)
                x = x.replace(Regex("<Override[^>]*vbaProject[^>]*/>"), "").replace(Regex("<Default[^>]*vbaProject[^>]*/>"), "")
                for (t in listOf("application/vnd.openxmlformats-officedocument.presentationml.slideshow.main+xml",
                    "application/vnd.openxmlformats-officedocument.presentationml.template.main+xml",
                    "application/vnd.ms-powerpoint.presentation.macroEnabled.main+xml",
                    "application/vnd.ms-powerpoint.slideshow.macroEnabled.main+xml",
                    "application/vnd.ms-powerpoint.template.macroEnabled.main+xml")) x = x.replace(t, main)
                out[k] = x.toByteArray(Charsets.UTF_8)
            } else if (changed.has(k)) out[k] = changed.getString(k).toByteArray(Charsets.UTF_8)
            else if (k.endsWith(".rels") && k.startsWith("_rels/")) out[k] = String(v, Charsets.UTF_8).replace(Regex("<Relationship [^>]*vbaProject[^>]*/>"), "").toByteArray(Charsets.UTF_8)
            else if (k == "ppt/_rels/presentation.xml.rels" && !changed.has(k)) out[k] = String(v, Charsets.UTF_8).replace(Regex("<Relationship [^>]*vbaProject[^>]*/>"), "").toByteArray(Charsets.UTF_8)
            else out[k] = v
        }
        val ks = changed.keys()
        while (ks.hasNext()) { val n = ks.next(); if (!out.containsKey(n) && !deleted.contains(n)) out[n] = changed.getString(n).toByteArray(Charsets.UTF_8) }
        val mk = media.keys()
        while (mk.hasNext()) { val n = mk.next(); out[n] = android.util.Base64.decode(media.getString(n), android.util.Base64.DEFAULT) }
        return writePackage(out)
    }

    fun htmlPpt(ppt: ByteArray): String {
        val body = "<div id=\"list\"></div><div id=\"pv\"><div id=\"pbox\"></div><div id=\"pcount\"></div>" +
            "<div id=\"pclose\">✕</div><div id=\"pnbtn\">Izoh</div><div id=\"pnotes\"></div></div>"
        return "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=5, user-scalable=yes\">" +
            "<style>" + Assets.text("pptx.css") + "</style></head><body>" + body +
            "<script>window.PPTB64=\"" + android.util.Base64.encodeToString(ppt, android.util.Base64.NO_WRAP) + "\";</script>" +
            "<script>" + Assets.text("ppt.js") + "</script><script>" + Assets.text("pptx.js") + "</script></body></html>"
    }

    fun html(pkg: Map<String, ByteArray>): String {
        val parts = org.json.JSONObject()
        for ((k, v) in pkg) {
            if (((k.startsWith("ppt/") && (k.endsWith(".xml") || k.endsWith(".rels"))) || k == "[Content_Types].xml") && v.size < 8_000_000)
                parts.put(k, String(v, Charsets.UTF_8))
        }
        val data = org.json.JSONObject().put("parts", parts).toString().replace("</", "<\\/")
        val body = "<div id=\"list\"></div><div id=\"pv\"><div id=\"pbox\"></div><div id=\"pcount\"></div>" +
            "<div id=\"pclose\">✕</div><div id=\"pnbtn\">Izoh</div><div id=\"pnotes\"></div></div>"
        return "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=5, user-scalable=yes\">" +
            "<style>" + Assets.text("pptx.css") + "</style></head><body>" + body +
            "<script>window.XDATA=" + data + ";</script><script>" + Assets.text("pptx.js") + "</script></body></html>"
    }
}


private val PALETTE = listOf(
    "Qora" to "#000000", "Oq" to "#FFFFFF", "Qizil" to "#E53935", "To'q sariq" to "#FB8C00", "Sariq" to "#FDD835",
    "Yashil" to "#43A047", "Moviy" to "#1E88E5", "To'q ko'k" to "#1A237E", "Binafsha" to "#8E24AA", "Kulrang" to "#757575"
)
private fun hexOf(name: String) = PALETTE.firstOrNull { it.first == name }?.second ?: "#000000"

@Composable
fun PptxScreen(doc: Loaded, c: Content.Pptx, onBack: () -> Unit, save: SaveFn, toast: (String) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var web by remember { mutableStateOf<WebView?>(null) }
    var count by remember { mutableStateOf(0) }
    var presenting by remember { mutableStateOf(false) }
    var edit by remember { mutableStateOf(false) }
    var dirty by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var sel by remember { mutableStateOf(JSONObject()) }
    var tab by remember { mutableStateOf(0) }
    var base by remember { mutableStateOf(c.bytes) }

    val bridge = remember {
        JsBridge { type, data ->
            when (type) {
                "ready" -> count = data.toIntOrNull() ?: 0
                "present" -> presenting = data == "1"
                "dirty" -> dirty = true
                "sel" -> try { sel = JSONObject(data) } catch (_: Exception) {}
                "toast" -> toast(data)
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
    val outName = doc.name.substringBeforeLast('.').ifBlank { "taqdimot" } + ".pptx"

    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { u ->
        if (u != null) scope.launch {
            try {
                val r = withContext(Dispatchers.IO) {
                    val raw = ctx.contentResolver.openInputStream(u)?.use { it.readBytes() } ?: throw IllegalStateException("Rasm o'qilmadi")
                    val o = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    android.graphics.BitmapFactory.decodeByteArray(raw, 0, raw.size, o)
                    var ss = 1
                    while (o.outWidth / ss > 1800 || o.outHeight / ss > 1800) ss *= 2
                    val o2 = android.graphics.BitmapFactory.Options().apply { inSampleSize = ss }
                    val bmp = android.graphics.BitmapFactory.decodeByteArray(raw, 0, raw.size, o2) ?: throw IllegalStateException("Rasm formati qo'llab-quvvatlanmaydi")
                    val png = (ctx.contentResolver.getType(u) ?: "").contains("png")
                    val bo = java.io.ByteArrayOutputStream()
                    bmp.compress(if (png) android.graphics.Bitmap.CompressFormat.PNG else android.graphics.Bitmap.CompressFormat.JPEG, 90, bo)
                    val b64 = android.util.Base64.encodeToString(bo.toByteArray(), android.util.Base64.NO_WRAP)
                    Triple((if (png) "data:image/png;base64," else "data:image/jpeg;base64,") + b64, if (png) "png" else "jpg", bmp.width to bmp.height)
                }
                web?.evaluateJavascript("addImage('${r.first}','${r.second}',${r.third.first},${r.third.second})", null)
            } catch (e: Exception) { toast("Rasm qo'shilmadi: ${e.message}") }
        }
    }

    fun js(code: String) { web?.evaluateJavascript(code, null) }
    fun st(k: String) = sel.optInt(k, 0) == 1

    fun regenerate(done: (ByteArray) -> Unit) {
        val w = web ?: return
        busy = true
        w.evaluateJavascript("buildParts()") { r ->
            scope.launch {
                try {
                    val json = JSONTokener(r).nextValue() as String
                    val bytes = withContext(Dispatchers.IO) { PptxIo.apply(base, json) }
                    done(bytes)
                } catch (e: Exception) {
                    toast("Saqlashda xatolik: ${e.message}")
                } finally { busy = false }
            }
        }
    }

    BackHandler(enabled = presenting || edit) {
        if (presenting) { js("closePresent()"); presenting = false }
        else { js("edMode(false)"); edit = false }
    }

    Column(Modifier.fillMaxSize()) {
        Surface(tonalElevation = 3.dp) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextButton(onClick = onBack) { Text("←") }
                Text(
                    doc.name + (if (dirty) " •" else "") + (if (count > 0) "  ·  $count" else ""),
                    modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis
                )
                TextButton(onClick = { js("present(-1)"); presenting = true }) { Text("▶") }
                TextButton(onClick = { edit = !edit; js("edMode($edit)") }) { Text(if (edit) "✓ Tayyor" else "✎ Tahrir") }
                TextButton(enabled = !busy, onClick = {
                    if (!dirty && doc.uri != null) Share.send(ctx, doc.uri, doc.name)
                    else regenerate { b -> Share.sendBytes(ctx, b, outName) }
                }) { Text("Yuborish") }
                if (dirty) TextButton(enabled = !busy, onClick = {
                    regenerate { b -> save("pptx", outName, b); base = b; js("markSaved()"); dirty = false }
                }) { Text("Saqlash") }
            }
        }
        if (edit) {
            Ribbon(listOf("Bosh", "Qo'shish", "Slayd"), tab, { tab = it }) {
                when (tab) {
                    0 -> {
                        RBtn("↶") { js("undo()") }
                        RBtn("↷") { js("redo()") }
                        RSep()
                        RBtn("B", st("b"), bold = true) { js("fmt('b')") }
                        RBtn("I", st("i")) { js("fmt('i')") }
                        RBtn("U", st("u")) { js("fmt('u')") }
                        RBtn("A+") { js("fmt('szd',2)") }
                        RBtn("A−") { js("fmt('szd',-2)") }
                        RMenu(sel.optDouble("sz", 18.0).toInt().toString(), listOf(10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 44, 54, 66, 80).map { it.toString() }) { js("fmt('sz',$it)") }
                        RMenu("Shrift", listOf("Calibri", "Arial", "Times New Roman", "Cambria", "Courier New")) { js("fmt('font','$it')") }
                        RSep()
                        RMenu("Matn rangi", PALETTE.map { it.first }) { js("fmt('color','${hexOf(it)}')") }
                        RBtn("⇤") { js("fmt('algn','l')") }
                        RBtn("↔") { js("fmt('algn','ctr')") }
                        RBtn("⇥") { js("fmt('algn','r')") }
                        RBtn("☰") { js("fmt('algn','just')") }
                        RMenu("Belgi", listOf("Yo'q", "Nuqta", "Raqam")) { js("fmt('bullet','${when (it) { "Nuqta" -> "char"; "Raqam" -> "num"; else -> "none" }}')") }
                        RSep()
                        RMenu("To'ldirish", PALETTE.map { it.first } + "Yo'q") { js("shapeFill('${if (it == "Yo'q") "none" else hexOf(it)}')") }
                        RMenu("Chiziq", PALETTE.map { it.first } + "Yo'q") { js("shapeLine('${if (it == "Yo'q") "none" else hexOf(it)}',1.5)") }
                        RBtn("⬆") { js("zOrder('front')") }
                        RBtn("⬇") { js("zOrder('back')") }
                        RBtn("🗑") { js("delShape()") }
                    }
                    1 -> {
                        RBtn("T Matn") { js("addText()") }
                        RMenu("Shakl", listOf("To'rtburchak", "Yumaloq burchak", "Oval", "Uchburchak", "Romb", "Strelka", "Yulduz", "Chiziq")) {
                            val k = when (it) { "To'rtburchak" -> "rect"; "Yumaloq burchak" -> "round"; "Oval" -> "oval"; "Uchburchak" -> "triangle"; "Romb" -> "diamond"; "Strelka" -> "arrow"; "Yulduz" -> "star"; else -> "line" }
                            js("addShape('$k')")
                        }
                        RBtn("🖼 Rasm") { imagePicker.launch("image/*") }
                    }
                    else -> {
                        RBtn("+ Yangi") { js("slideOp('new')") }
                        RBtn("⧉ Nusxa") { js("slideOp('dup')") }
                        RBtn("↑") { js("slideOp('up')") }
                        RBtn("↓") { js("slideOp('down')") }
                        RBtn("✕ O'chirish") { js("slideOp('del')") }
                        RSep()
                        RBtn("Izoh") { js("toggleNotes()") }
                    }
                }
            }
        } else {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp)) {
                TextButton(onClick = { js("toggleNotes()") }) { Text("Izohlar") }
            }
        }
        HtmlView(c.html, bridge, Modifier.fillMaxSize(), overview = false, resolver = resolver) { web = it }
    }
}
