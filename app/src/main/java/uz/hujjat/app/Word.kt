package uz.hujjat.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.print.PrintManager
import android.webkit.WebView
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.json.JSONTokener
import java.io.ByteArrayOutputStream

private fun WebView.js(code: String) = evaluateJavascript(code, null)
private fun q(s: String) = JSONObject.quote(s)

private fun imageToDataUri(ctx: Context, uri: Uri): Triple<String, Int, Int>? {
    return try {
        val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return null
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, o)
        var sample = 1
        while (o.outWidth / sample > 1600) sample *= 2
        val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
            ?: return null
        val png = (ctx.contentResolver.getType(uri) ?: "").contains("png")
        val out = ByteArrayOutputStream()
        bmp.compress(if (png) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG, 88, out)
        val dw = minOf(bmp.width, 560)
        val dh = (bmp.height.toFloat() * dw / bmp.width).toInt()
        Triple(dataUri(if (png) "image/png" else "image/jpeg", out.toByteArray()), dw, dh)
    } catch (e: Exception) {
        null
    }
}

@Composable
fun WordScreen(doc: Loaded, c: Content.Docx, onBack: () -> Unit, save: SaveFn, toast: (String) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var web by remember { mutableStateOf<WebView?>(null) }
    var tab by remember { mutableStateOf(0) }
    var st by remember { mutableStateOf(JSONObject()) }
    var dirty by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf(false) }
    var dlg by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }

    val bridge = remember {
        JsBridge { type, data ->
            when (type) {
                "state" -> try { st = JSONObject(data) } catch (_: Exception) {}
                "dirty" -> dirty = true
                "edit" -> editing = data == "1"
                "toast" -> toast(data)
            }
        }
    }

    val outName = doc.name.substringBeforeLast('.').ifBlank { "hujjat" } + ".docx"

    fun regenerate(done: (ByteArray) -> Unit) {
        val w = web ?: return
        busy = true
        w.evaluateJavascript("serialize()") { r ->
            scope.launch {
                try {
                    val json = JSONTokener(r).nextValue() as String
                    val bytes = withContext(Dispatchers.IO) { DocxPatch.apply(c.bytes, json) }
                    done(bytes)
                } catch (e: Exception) {
                    toast("Saqlashda xatolik: ${e.message}")
                } finally {
                    busy = false
                }
            }
        }
    }

    val pickImage = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            scope.launch {
                val r = withContext(Dispatchers.IO) { imageToDataUri(ctx, uri) }
                if (r == null) toast("Rasmni o'qib bo'lmadi")
                else web?.js("insertImg(${q(r.first)},${r.second},${r.third})")
            }
        }
    }

    fun on(k: String) = st.optBoolean(k, false)
    fun cmd(n: String) { web?.js("cmd('$n')") }

    Column(Modifier.fillMaxSize()) {
        androidx.compose.material3.Surface(tonalElevation = 3.dp) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                verticalAlignment = androidx.compose.ui.Alignment.CenterVertically
            ) {
                TextButton(onClick = onBack) { Text("←") }
                Text(
                    doc.name + if (dirty) " •" else "",
                    modifier = Modifier.weight(1f), maxLines = 1,
                    overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                )
                TextButton(enabled = !busy, onClick = {
                    regenerate { b -> save("docx", outName, b); dirty = false }
                }) { Text("Saqlash") }
                TextButton(enabled = !busy, onClick = {
                    if (!dirty && doc.uri != null) Share.send(ctx, doc.uri, doc.name)
                    else regenerate { b -> Share.sendBytes(ctx, b, outName) }
                }) { Text("Yuborish") }
            }
        }

        Ribbon(listOf("Bosh", "Qo'shish", "Jadval", "Ko'rish"), tab, { tab = it }) {
            when (tab) {
                0 -> {
                    RBtn("↶") { cmd("undo") }
                    RBtn("↷") { cmd("redo") }
                    RSep()
                    RMenu(st.optString("font", "Shrift").ifBlank { "Shrift" }.take(10),
                        listOf("Calibri", "Arial", "Times New Roman", "Cambria", "Georgia", "Verdana", "Courier New", "Roboto")
                    ) { web?.js("setFont(${q(it)})") }
                    RMenu(if (st.has("size")) st.optDouble("size").toInt().toString() else "Hajm",
                        listOf(8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72).map { it.toString() }
                    ) { web?.js("setSize($it)") }
                    RBtn("A+") { web?.js("bumpSize(1)") }
                    RBtn("A−") { web?.js("bumpSize(-1)") }
                    RSep()
                    RBtn("B", on("bold"), bold = true) { cmd("bold") }
                    RBtn("I", on("italic")) { cmd("italic") }
                    RBtn("U", on("underline")) { cmd("underline") }
                    RBtn("S", on("strikeThrough")) { cmd("strikeThrough") }
                    RBtn("A", color = Color(0xFFC00000)) { dlg = "color" }
                    RBtn("▮", color = Color(0xFFD4A900)) { dlg = "hilite" }
                    RSep()
                    RBtn("⇤", on("justifyLeft")) { cmd("justifyLeft") }
                    RBtn("↔", on("justifyCenter")) { cmd("justifyCenter") }
                    RBtn("⇥", on("justifyRight")) { cmd("justifyRight") }
                    RBtn("☰", on("justifyFull")) { cmd("justifyFull") }
                    RSep()
                    RBtn("• ≡", on("insertUnorderedList")) { cmd("insertUnorderedList") }
                    RBtn("1. ≡", on("insertOrderedList")) { cmd("insertOrderedList") }
                    RBtn("→≡") { cmd("indent") }
                    RBtn("←≡") { cmd("outdent") }
                    RSep()
                    RMenu("Uslub", listOf("Oddiy", "Sarlavha 1", "Sarlavha 2", "Sarlavha 3")) {
                        val tag = when (it) { "Sarlavha 1" -> "h1"; "Sarlavha 2" -> "h2"; "Sarlavha 3" -> "h3"; else -> "p" }
                        web?.js("setBlock('$tag')")
                    }
                    RBtn("Tx") { cmd("removeFormat") }
                }
                1 -> {
                    RBtn("▦ Jadval") { dlg = "table" }
                    RBtn("🖼 Rasm") { pickImage.launch("image/*") }
                    RBtn("🔗 Havola") { dlg = "link" }
                    RBtn("⤓ Sahifa uzilishi") { web?.js("pageBreak()") }
                }
                2 -> {
                    RBtn("Qator ↓") { web?.js("tblOp('rowBelow')") }
                    RBtn("Qator ↑") { web?.js("tblOp('rowAbove')") }
                    RBtn("Ustun →") { web?.js("tblOp('colRight')") }
                    RBtn("Ustun ←") { web?.js("tblOp('colLeft')") }
                    RSep()
                    RBtn("Qatorni o'chir") { web?.js("tblOp('delRow')") }
                    RBtn("Ustunni o'chir") { web?.js("tblOp('delCol')") }
                    RBtn("Jadvalni o'chir") { web?.js("tblOp('delTable')") }
                }
                else -> {
                    RBtn(if (editing) "✎ Tahrir: yoqilgan" else "✎ Tahrirlash", editing) { web?.js("setEdit(${!editing})") }
                    RBtn("🔍 Qidirish") { dlg = "find" }
                    RBtn("🖨 PDF / Bosma") {
                        val w = web
                        if (w != null) {
                            val pm = ctx.getSystemService(Context.PRINT_SERVICE) as PrintManager
                            pm.print(outName.removeSuffix(".docx"), w.createPrintDocumentAdapter(outName), null)
                        }
                    }
                }
            }
        }

        Box(Modifier.weight(1f).fillMaxWidth()) {
            HtmlView(c.html, bridge, Modifier.fillMaxSize()) { web = it }
        }
    }

    when (dlg) {
        "color" -> ColorDialog("Matn rangi", { web?.js("cmd('foreColor',${q(it)})"); dlg = "" }) { dlg = "" }
        "hilite" -> ColorDialog("Belgilash rangi", { web?.js("cmd('hiliteColor',${q(it)})"); dlg = "" }) { dlg = "" }
        "table" -> {
            var r by remember { mutableStateOf("3") }
            var cc by remember { mutableStateOf("3") }
            AlertDialog(
                onDismissRequest = { dlg = "" },
                title = { Text("Jadval qo'shish") },
                text = {
                    Row(horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(r, { r = it.filter(Char::isDigit).take(2) }, label = { Text("Qator") }, singleLine = true, modifier = Modifier.weight(1f))
                        OutlinedTextField(cc, { cc = it.filter(Char::isDigit).take(2) }, label = { Text("Ustun") }, singleLine = true, modifier = Modifier.weight(1f))
                    }
                },
                confirmButton = {
                    Button(onClick = {
                        val rr = (r.toIntOrNull() ?: 3).coerceIn(1, 30)
                        val c2 = (cc.toIntOrNull() ?: 3).coerceIn(1, 12)
                        web?.js("insertTable($rr,$c2)"); dlg = ""
                    }) { Text("Qo'shish") }
                },
                dismissButton = { TextButton(onClick = { dlg = "" }) { Text("Bekor") } }
            )
        }
        "link" -> {
            var u by remember { mutableStateOf("https://") }
            AlertDialog(
                onDismissRequest = { dlg = "" },
                title = { Text("Havola") },
                text = { OutlinedTextField(u, { u = it }, singleLine = true, label = { Text("Manzil") }) },
                confirmButton = { Button(onClick = { web?.js("link(${q(u)})"); dlg = "" }) { Text("Qo'shish") } },
                dismissButton = { TextButton(onClick = { dlg = "" }) { Text("Bekor") } }
            )
        }
        "find" -> {
            var a by remember { mutableStateOf("") }
            var b by remember { mutableStateOf("") }
            AlertDialog(
                onDismissRequest = { dlg = "" },
                title = { Text("Qidirish va almashtirish") },
                text = {
                    Column(verticalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(a, { a = it }, singleLine = true, label = { Text("Qidirish") })
                        OutlinedTextField(b, { b = it }, singleLine = true, label = { Text("Almashtirish") })
                        Row(horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(onClick = { web?.js("findText(${q(a)},true)") }) { Text("◀") }
                            OutlinedButton(onClick = { web?.js("findText(${q(a)},false)") }) { Text("▶") }
                            OutlinedButton(onClick = { web?.js("replaceSel(${q(b)})") }) { Text("Almashtir") }
                        }
                        OutlinedButton(onClick = { web?.js("replaceAll(${q(a)},${q(b)})") }) { Text("Hammasini almashtirish") }
                    }
                },
                confirmButton = { TextButton(onClick = { dlg = "" }) { Text("Yopish") } }
            )
        }
    }
}
