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
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

object PdfIo {
    fun html(): String {
        return "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no\">" +
            "<style>" + Assets.text("pdfview.css") + "</style></head><body>" +
            "<div id=\"wrap\"><div id=\"pages\"></div></div><div id=\"grid\"></div>" +
            "<div id=\"tbox\"><textarea id=\"tarea\"></textarea><div class=\"btns\"><button id=\"tok\">OK</button><button id=\"tcancel\">Bekor</button></div></div>" +
            "<div id=\"sigbox\"><canvas id=\"sigcv\"></canvas><div class=\"btns\"><button id=\"sigsaved\" style=\"display:none\">Saqlangan</button><button id=\"sigclear\">Tozalash</button><button id=\"sigcancel\">Bekor</button><button id=\"sigok\">OK</button></div></div>" +
            "<script src=\"/pdfjs/pdf-lib.min.js\"></script><script src=\"/pdfjs/fontkit.umd.min.js\" onerror=\"void 0\"></script>" +
            "<script type=\"module\">import * as L from '/pdfjs/pdf.min.mjs';window.pdfjsLib=L;window.dispatchEvent(new Event('pdfjs-ready'));</script>" +
            "<script>" + Assets.text("pdfview.js") + "</script></body></html>"
    }
}

private val PCOL = listOf(
    "Sariq" to "#FFEB3B", "Yashil" to "#8BC34A", "Pushti" to "#F48FB1", "Havorang" to "#4FC3F7",
    "Qizil" to "#E53935", "Ko'k" to "#1E88E5", "Qora" to "#000000", "Oq" to "#FFFFFF", "To'q sariq" to "#FB8C00"
)

@Composable
fun PdfWebScreen(
    doc: Loaded, startPages: Boolean, mergeQueue: List<android.net.Uri>, onBack: () -> Unit, save: SaveFn, toast: (String) -> Unit
) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var web by remember { mutableStateOf<WebView?>(null) }
    var tab by remember { mutableStateOf(0) }
    var page by remember { mutableStateOf(1) }
    var total by remember { mutableStateOf(0) }
    var zoom by remember { mutableStateOf(100) }
    var dirty by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var pmode by remember { mutableStateOf(false) }
    var nsel by remember { mutableStateOf(0) }
    var annots by remember { mutableStateOf(0) }
    var tool by remember { mutableStateOf("view") }
    var searching by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    var sres by remember { mutableStateOf("") }
    var night by remember { mutableStateOf(false) }
    var passAsk by remember { mutableStateOf<String?>(null) }
    var passText by remember { mutableStateOf("") }
    var outline by remember { mutableStateOf(JSONArray()) }
    var showOutline by remember { mutableStateOf(false) }
    var gotoDlg by remember { mutableStateOf(false) }
    var gotoText by remember { mutableStateOf("") }
    var extras by remember { mutableStateOf(mergeQueue) }
    val outBase = doc.name.substringBeforeLast('.').ifBlank { "hujjat" }

    fun js(c: String) { web?.evaluateJavascript(c, null) }
    fun qs(s: String) = JSONObject.quote(s)

    val bridge = remember {
        JsBridge { type, data ->
            when (type) {
                "ready" -> { val first = total == 0; total = data.toIntOrNull() ?: 0; if (first) { if (mergeQueue.isNotEmpty()) js("mergeUrls([" + mergeQueue.indices.joinToString(",") { "'/m/p$it'" } + "])") else if (startPages) js("pagesMode(true)") } }
                "page" -> page = data.toIntOrNull() ?: 1
                "zoom" -> zoom = data.toIntOrNull() ?: 100
                "dirty" -> dirty = true
                "busy" -> busy = data == "1"
                "pmode" -> pmode = data == "1"
                "selpages" -> nsel = data.toIntOrNull() ?: 0
                "annots" -> annots = data.toIntOrNull() ?: 0
                "tool" -> tool = data
                "toast" -> toast(data)
                "error" -> toast(data)
                "needpass" -> { passAsk = data; passText = "" }
                "outline" -> try { outline = JSONArray(data) } catch (_: Exception) {}
                "search" -> try {
                    val o = JSONObject(data)
                    sres = if (o.optInt("n") == 0) (if (o.optBoolean("done")) "Topilmadi" else "...") else "${o.optInt("cur")} / ${o.optInt("n")}"
                } catch (_: Exception) {}
                "pdf" -> try {
                    val o = JSONObject(data)
                    val bytes = android.util.Base64.decode(o.getString("b64"), android.util.Base64.DEFAULT)
                    when (o.getString("mode")) {
                        "share" -> Share.sendBytes(ctx, bytes, "$outBase.pdf")
                        "extract" -> save("pdf", outBase + "_ajratma.pdf", bytes)
                        else -> { save("pdf", if (doc.name.endsWith(".pdf", true)) doc.name else "$outBase.pdf", bytes); dirty = false }
                    }
                } catch (e: Exception) { toast("Saqlab bo'lmadi: ${e.message}") }
            }
        }
    }
    val resolver = remember {
        { name: String ->
            if (name == "doc.pdf") doc.uri?.let { u -> ctx.contentResolver.openInputStream(u)?.use { it.readBytes() } }
            else name.removePrefix("p").toIntOrNull()?.let { i -> extras.getOrNull(i)?.let { u -> ctx.contentResolver.openInputStream(u)?.use { it.readBytes() } } }
        }
    }

    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { u ->
        if (u != null) scope.launch {
            try {
                val r = withContext(Dispatchers.IO) {
                    val raw = ctx.contentResolver.openInputStream(u)?.use { it.readBytes() } ?: throw IllegalStateException("Rasm o'qilmadi")
                    val o = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    android.graphics.BitmapFactory.decodeByteArray(raw, 0, raw.size, o)
                    var ss = 1
                    while (o.outWidth / ss > 1600 || o.outHeight / ss > 1600) ss *= 2
                    val bmp = android.graphics.BitmapFactory.decodeByteArray(raw, 0, raw.size, android.graphics.BitmapFactory.Options().apply { inSampleSize = ss })
                        ?: throw IllegalStateException("Rasm formati noto'g'ri")
                    val png = (ctx.contentResolver.getType(u) ?: "").contains("png")
                    val bo = java.io.ByteArrayOutputStream()
                    bmp.compress(if (png) android.graphics.Bitmap.CompressFormat.PNG else android.graphics.Bitmap.CompressFormat.JPEG, 90, bo)
                    Triple((if (png) "data:image/png;base64," else "data:image/jpeg;base64,") + android.util.Base64.encodeToString(bo.toByteArray(), android.util.Base64.NO_WRAP), bmp.width, bmp.height)
                }
                js("addImage('${r.first}',${r.second},${r.third})")
            } catch (e: Exception) { toast("Rasm qo'shilmadi: ${e.message}") }
        }
    }
    val mergePicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { list ->
        if (list.isNotEmpty()) {
            extras = list
            js("mergeUrls([" + list.indices.joinToString(",") { "'/m/p$it'" } + "])")
        }
    }

    BackHandler(enabled = pmode || searching || tool != "view") {
        when {
            pmode -> js("pagesMode(false)")
            searching -> { searching = false; js("searchClear()") }
            else -> js("setTool('view')")
        }
    }

    Column(Modifier.fillMaxSize()) {
        Surface(tonalElevation = 3.dp) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = onBack) { Text("←") }
                Text(
                    doc.name + (if (dirty) " •" else "") + (if (total > 0) "  ·  $page/$total" else ""),
                    modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis
                )
                TextButton(onClick = { searching = !searching; if (!searching) js("searchClear()") }) { Text("⌕") }
                TextButton(enabled = !busy, onClick = { js("exportPdf('share')") }) { Text("Yuborish") }
                TextButton(enabled = !busy && (dirty || annots > 0), onClick = { js("exportPdf('save')") }) { Text(if (busy) "..." else "Saqlash") }
            }
        }
        if (searching) {
            Surface(tonalElevation = 2.dp) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = query, onValueChange = { query = it }, singleLine = true,
                        modifier = Modifier.weight(1f).padding(vertical = 2.dp), placeholder = { Text("Qidirish") },
                        keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(imeAction = androidx.compose.ui.text.input.ImeAction.Search),
                        keyboardActions = androidx.compose.foundation.text.KeyboardActions(onSearch = { js("search(${qs(query)})") })
                    )
                    Text(sres, modifier = Modifier.padding(horizontal = 6.dp))
                    TextButton(onClick = { js("searchPrev()") }) { Text("↑") }
                    TextButton(onClick = { js("searchNext()") }) { Text("↓") }
                }
            }
        }
        Ribbon(listOf("Ko'rish", "Izoh", "Sahifalar"), tab, { tab = it }) {
            when (tab) {
                0 -> {
                    RBtn("−") { js("zoomBy(0.8)") }
                    RBtn("$zoom%") { js("zoomFit()") }
                    RBtn("+") { js("zoomBy(1.25)") }
                    RSep()
                    RBtn("Sahifa") { gotoText = page.toString(); gotoDlg = true }
                    RBtn("☰ Mundarija") { showOutline = true }
                    RBtn("◐ Tun", night) { night = !night; js("setNight($night)") }
                }
                1 -> {
                    RBtn("↶") { js("annUndo()") }
                    RBtn("↷") { js("annRedo()") }
                    RSep()
                    RBtn("Belgi", tool == "hl") { js("setTool('hl')") }
                    RBtn("U", tool == "ul") { js("setTool('ul')") }
                    RBtn("S", tool == "st") { js("setTool('st')") }
                    RBtn("✎ Qalam", tool == "pen") { js("setTool('pen')") }
                    RBtn("T Matn", tool == "text") { js("setTool('text')") }
                    RMenu("Shakl", listOf("To'rtburchak", "Oval", "Chiziq", "Strelka")) {
                        js("setTool('${when (it) { "To'rtburchak" -> "rect"; "Oval" -> "oval"; "Chiziq" -> "line"; else -> "arrow" }}')")
                    }
                    RBtn("✍ Imzo") { js("openSignature()") }
                    RBtn("🖼") { imagePicker.launch("image/*") }
                    RSep()
                    RMenu("Rang", PCOL.map { it.first }) { n -> js("setColor('${PCOL.first { it.first == n }.second}')") }
                    RMenu("Qalinlik", listOf("1", "2", "3", "5", "8")) { js("setWidth($it)") }
                    RMenu("Shrift", listOf("10", "12", "14", "16", "20", "24", "32")) { js("setFont($it)") }
                    RSep()
                    RBtn("✥ Ko'chirish", tool == "move") { js("setTool('move')") }
                    RBtn("⌫ O'chirgich", tool == "eraser") { js("setTool('eraser')") }
                    RBtn("✓ Tayyor") { js("setTool('view')") }
                }
                else -> {
                    RBtn(if (pmode) "▤ Ro'yxat" else "▦ Miniatyura", pmode) { js("pagesMode(${!pmode})") }
                    if (pmode) {
                        RBtn("Hammasi") { js("gridSelectAll(true)") }
                        RBtn("Bekor") { js("gridSelectAll(false)") }
                    }
                    RSep()
                    RBtn("⟳") { js("pgRotate(90)") }
                    RBtn("⟲") { js("pgRotate(-90)") }
                    RBtn("🗑") { js("pgDelete()") }
                    RBtn("＋ Bo'sh") { js("pgBlank()") }
                    RBtn("⧉") { js("pgDup()") }
                    RBtn("↑") { js("pgMove(-1)") }
                    RBtn("↓") { js("pgMove(1)") }
                    RBtn("Ajratish${if (nsel > 0) " ($nsel)" else ""}") { js("pgExtract()") }
                    RBtn("⊕ Birlashtirish") { mergePicker.launch(arrayOf("application/pdf")) }
                    RBtn("↶ Qaytarish") { js("pgUndo()") }
                }
            }
        }
        HtmlView(PdfIo.html(), bridge, Modifier.fillMaxSize(), overview = false, resolver = resolver, zoomable = false) { web = it }
    }

    if (passAsk != null) {
        AlertDialog(
            onDismissRequest = { passAsk = null; onBack() },
            title = { Text(if (passAsk == "wrong") "Parol noto'g'ri" else "PDF parol bilan himoyalangan") },
            text = { OutlinedTextField(value = passText, onValueChange = { passText = it }, singleLine = true, placeholder = { Text("Parol") }) },
            confirmButton = { TextButton(onClick = { val p = passText; passAsk = null; js("setPassword(${qs(p)})") }) { Text("Ochish") } },
            dismissButton = { TextButton(onClick = { passAsk = null; onBack() }) { Text("Bekor") } }
        )
    }
    if (gotoDlg) {
        AlertDialog(
            onDismissRequest = { gotoDlg = false },
            title = { Text("Sahifaga o'tish (1–$total)") },
            text = { OutlinedTextField(value = gotoText, onValueChange = { gotoText = it.filter { c -> c.isDigit() } }, singleLine = true) },
            confirmButton = { TextButton(onClick = { gotoDlg = false; js("goPage(${gotoText.toIntOrNull() ?: 1})") }) { Text("O'tish") } },
            dismissButton = { TextButton(onClick = { gotoDlg = false }) { Text("Bekor") } }
        )
    }
    if (showOutline) {
        AlertDialog(
            onDismissRequest = { showOutline = false },
            title = { Text("Mundarija") },
            text = {
                Column(Modifier.padding(0.dp)) {
                    if (outline.length() == 0) Text("Mundarija yo'q")
                    for (i in 0 until minOf(outline.length(), 60)) {
                        val o = outline.getJSONObject(i)
                        TextButton(onClick = { showOutline = false; if (o.optInt("p") > 0) js("goPage(${o.optInt("p")})") }) {
                            Text("  ".repeat(o.optInt("l")) + o.optString("t"), maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showOutline = false }) { Text("Yopish") } }
        )
    }
}
