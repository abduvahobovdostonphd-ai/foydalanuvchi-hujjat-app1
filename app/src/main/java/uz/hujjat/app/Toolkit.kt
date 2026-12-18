package uz.hujjat.app

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import android.webkit.WebView
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import com.googlecode.tesseract.android.TessBaseAPI
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.concurrent.ConcurrentHashMap

object ToolkitIo {
    fun html(): String =
        "<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head><body>" +
            "<script src=\"/pdfjs/pdf-lib.min.js\"></script>" +
            "<script type=\"module\">import * as L from '/pdfjs/pdf.min.mjs';window.pdfjsLib=L;window.dispatchEvent(new Event('pdfjs-ready'));</script>" +
            "<script>" + Assets.text("tk.js") + "</script></body></html>"
}

/** Rasmni JPEG/PNG ko'rinishiga keltirish: EXIF bo'yicha burish, noma'lum formatni JPEG'ga o'tkazish. */
internal fun prepareImage(raw: ByteArray, maxSide: Int = 5200): ByteArray {
    val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(raw, 0, raw.size, o)
    if (o.outWidth <= 0) throw IllegalStateException("Rasm formati noto'g'ri")
    val rot = try {
        when (android.media.ExifInterface(ByteArrayInputStream(raw)).getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION, 1)) {
            6 -> 90f; 3 -> 180f; 8 -> 270f; else -> 0f
        }
    } catch (_: Throwable) { 0f }
    val big = maxOf(o.outWidth, o.outHeight)
    val isJpeg = raw.size > 2 && raw[0] == 0xFF.toByte() && raw[1] == 0xD8.toByte()
    val isPng = raw.size > 4 && raw[0] == 0x89.toByte() && raw[1] == 0x50.toByte()
    if (rot == 0f && big <= maxSide && (isJpeg || isPng)) return raw
    var ss = 1
    while (big / ss > maxSide) ss *= 2
    var bmp = BitmapFactory.decodeByteArray(raw, 0, raw.size, BitmapFactory.Options().apply { inSampleSize = ss })
        ?: throw IllegalStateException("Rasm formati noto'g'ri")
    if (rot != 0f) bmp = Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, Matrix().apply { postRotate(rot) }, true)
    val bo = ByteArrayOutputStream()
    bmp.compress(Bitmap.CompressFormat.JPEG, 95, bo)
    return bo.toByteArray()
}

private fun readUri(ctx: Context, u: Uri): ByteArray =
    ctx.contentResolver.openInputStream(u)?.use { it.readBytes() } ?: throw IllegalStateException("Fayl o'qilmadi")

private fun baseName(ctx: Context, u: Uri): String =
    Parsers.displayName(ctx, u).substringBeforeLast('.').ifBlank { "Hujjat" }

private class TkEngine {
    var web: WebView? = null
    var ready = false
    private val queue = ArrayList<String>()
    fun run(js: String) {
        if (ready && web != null) web!!.evaluateJavascript(js, null) else queue.add(js)
    }
    fun flush() { queue.forEach { web?.evaluateJavascript(it, null) }; queue.clear() }
}

private fun q(s: String) = JSONObject.quote(s)

private fun kindOf(name: String) = when (name.substringAfterLast('.', "").lowercase()) {
    "pdf" -> "pdf"; "docx" -> "docx"; "xlsx" -> "xlsx"; "zip" -> "zip"; "csv" -> "csv"; else -> "txt"
}

@Composable
private fun Panel(title: String, hint: String, content: @Composable () -> Unit) {
    Surface(color = MaterialTheme.colorScheme.surface, shape = androidx.compose.foundation.shape.RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold, fontSize = 15.sp)
            if (hint.isNotEmpty()) Text(hint, fontSize = 12.sp, color = muted(), lineHeight = 16.sp)
            content()
        }
    }
}

/** Konvertor va Parol qo'yish. kind = "convert" | "password" */
@Composable
fun ToolkitScreen(kind: String, onBack: () -> Unit, save: SaveFn, toast: (String) -> Unit, openFile: (Uri) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val eng = remember { TkEngine() }
    val store = remember { ConcurrentHashMap<String, ByteArray>() }
    var busy by remember { mutableStateOf<String?>(null) }
    DisposableEffect(Unit) { onDispose { store.clear() } }
    BackHandler(enabled = true) { onBack() }

    val bridge = remember {
        JsBridge { type, data ->
            when (type) {
                "ready" -> { eng.ready = true; eng.flush() }
                "progress" -> busy = "Bajarilmoqda... $data"
                "error" -> { busy = null; toast(data) }
                "result" -> try {
                    val o = JSONObject(data)
                    val name = o.getString("name")
                    val bytes = android.util.Base64.decode(o.getString("b64"), android.util.Base64.DEFAULT)
                    busy = null
                    save(kindOf(name), name, bytes)
                } catch (e: Throwable) { busy = null; toast("Natijani saqlab bo'lmadi: ${e.message}") }
            }
        }
    }

    // ---- tanlovlar
    var pdfUri by remember { mutableStateOf<Uri?>(null) }
    var pw1 by remember { mutableStateOf("") }
    var pw2 by remember { mutableStateOf("") }
    var action by remember { mutableStateOf("") }

    fun runAsync(msg: String, block: suspend () -> Unit) {
        scope.launch {
            busy = msg
            try { block() } catch (e: Throwable) { busy = null; toast(e.message ?: "Xatolik yuz berdi") }
        }
    }

    val pickPdf = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u ->
        if (u == null) return@rememberLauncherForActivityResult
        if (kind == "password") { pdfUri = u; return@rememberLauncherForActivityResult }
        val base = baseName(ctx, u)
        runAsync("PDF tayyorlanmoqda...") {
            val b = withContext(Dispatchers.IO) { readUri(ctx, u) }
            store["in.pdf"] = b
            if (action == "pdf2img") eng.run("tkPdf2Img('in.pdf', ${q(base)})")
            else eng.run("tkPdf2Docx('in.pdf', ${q("$base.docx")})")
        }
    }
    val pickImages = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { list ->
        if (list.isEmpty()) return@rememberLauncherForActivityResult
        runAsync("Rasmlar tayyorlanmoqda...") {
            val names = withContext(Dispatchers.IO) {
                list.mapIndexed { i, u -> val n = "img$i"; store[n] = prepareImage(readUri(ctx, u)); n }
            }
            val out = if (list.size == 1) baseName(ctx, list[0]) else "Rasmlar"
            eng.run("tkImg2Pdf(${names.joinToString(",", "[", "]") { q(it) }}, ${q("$out.pdf")})")
        }
    }
    val pickXlsx = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u ->
        if (u == null) return@rememberLauncherForActivityResult
        val base = baseName(ctx, u)
        runAsync("Jadval o'qilmoqda...") {
            val json = withContext(Dispatchers.IO) {
                val pkg = readPackage(readUri(ctx, u))
                val o = JSONObject()
                for ((k, v) in pkg) if (k == "xl/workbook.xml" || k == "xl/_rels/workbook.xml.rels" || k == "xl/sharedStrings.xml" ||
                    (k.startsWith("xl/worksheets/") && k.endsWith(".xml"))) o.put(k, String(v, Charsets.UTF_8))
                if (!o.has("xl/workbook.xml")) throw IllegalStateException("Bu XLSX fayli emas yoki buzilgan")
                o.toString().toByteArray(Charsets.UTF_8)
            }
            store["parts.json"] = json
            eng.run("fetch('/m/parts.json').then(r=>r.json()).then(p=>tkXlsx2Csv(p, ${q(base)})).catch(e=>Android.post('error',String(e)))")
        }
    }
    val pickCsv = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u ->
        if (u == null) return@rememberLauncherForActivityResult
        val base = baseName(ctx, u)
        runAsync("CSV o'qilmoqda...") {
            store["in.csv"] = withContext(Dispatchers.IO) { readUri(ctx, u) }
            eng.run("tkCsv2Xlsx('in.csv', ${q("$base.xlsx")})")
        }
    }
    val pickOffice = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u ->
        if (u != null) {
            try { ctx.contentResolver.takePersistableUriPermission(u, android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION) } catch (_: Throwable) {}
            toast("Yuqoridagi \"🖨 PDF / Bosma\" tugmasini bosing va \"PDF sifatida saqlash\"ni tanlang")
            openFile(u)
        }
    }

    androidx.compose.foundation.layout.Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = onBack) { Text("←") }
                Text(if (kind == "password") "Parol qo'yish" else "Konvertor", fontSize = 20.sp, fontWeight = androidx.compose.ui.text.font.FontWeight.Bold)
            }
            Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 6.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (kind == "password") {
                    Panel("PDF faylga parol", "Fayl AES-128 bilan shifrlanadi. Parolsiz ochib bo'lmaydi. Parolni unutsangiz, tiklab bo'lmaydi.") {
                        OutlinedButton(onClick = { pickPdf.launch(arrayOf("application/pdf")) }) {
                            Text(if (pdfUri == null) "PDF tanlash" else Parsers.displayName(ctx, pdfUri!!))
                        }
                        OutlinedTextField(pw1, { pw1 = it }, label = { Text("Parol") }, singleLine = true,
                            visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password), modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(pw2, { pw2 = it }, label = { Text("Parolni takrorlang") }, singleLine = true,
                            visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password), modifier = Modifier.fillMaxWidth())
                        Button(
                            enabled = pdfUri != null && pw1.isNotEmpty() && busy == null,
                            onClick = {
                                if (pw1 != pw2) { toast("Parollar bir xil emas"); return@Button }
                                if (pw1.length < 4) { toast("Parol kamida 4 belgi bo'lsin"); return@Button }
                                val u = pdfUri!!
                                runAsync("Himoyalanmoqda...") {
                                    store["in.pdf"] = withContext(Dispatchers.IO) { readUri(ctx, u) }
                                    eng.run("tkEncrypt('in.pdf', ${q(pw1)}, ${q(baseName(ctx, u) + "_himoyalangan.pdf")})")
                                }
                            }
                        ) { Text("Himoyalash va saqlash") }
                    }
                    Panel("Word, Excel, PowerPoint", "Ofis fayllariga parol qo'yish hozircha mavjud emas. Ularni PDF'ga aylantirib, shu yerda himoyalashingiz mumkin.") {}
                } else {
                    Panel("Rasm → PDF", "Bir yoki bir nechta rasmni bitta PDF'ga yig'adi (tanlash tartibida).") {
                        Button(enabled = busy == null, onClick = { pickImages.launch(arrayOf("image/*")) }) { Text("Rasmlarni tanlash") }
                    }
                    Panel("PDF → Rasm", "Har bir sahifa yuqori sifatli JPG bo'ladi, hammasi bitta ZIP faylda.") {
                        Button(enabled = busy == null, onClick = { action = "pdf2img"; pickPdf.launch(arrayOf("application/pdf")) }) { Text("PDF tanlash") }
                    }
                    Panel("PDF → Word", "Matnli PDF'dan tahrirlanadigan DOCX qiladi. Faqat matn o'tadi, rasm va jadval chiziqlari o'tmaydi. Skaner qilingan PDF uchun \"Rasmdan matn\" dan foydalaning.") {
                        Button(enabled = busy == null, onClick = { action = "pdf2docx"; pickPdf.launch(arrayOf("application/pdf")) }) { Text("PDF tanlash") }
                    }
                    Panel("Excel → CSV", "XLSX jadvalini CSV'ga o'tkazadi (bir nechta varaq bo'lsa, ZIP). Formulalar o'rniga hisoblangan qiymat yoziladi.") {
                        Button(enabled = busy == null, onClick = { pickXlsx.launch(arrayOf("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/octet-stream")) }) { Text("XLSX tanlash") }
                    }
                    Panel("CSV → Excel", "CSV (vergul, nuqtali vergul yoki tab bilan) faylni XLSX jadvaliga aylantiradi.") {
                        Button(enabled = busy == null, onClick = { pickCsv.launch(arrayOf("text/*", "application/vnd.ms-excel", "application/octet-stream")) }) { Text("CSV tanlash") }
                    }
                    Panel("Word / Excel → PDF", "Faylni ochadi, undan keyin \"🖨 PDF / Bosma\" orqali PDF sifatida saqlaysiz.") {
                        Button(enabled = busy == null, onClick = { pickOffice.launch(arrayOf("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/msword", "application/vnd.ms-excel")) }) { Text("Fayl tanlash") }
                    }
                }
                Row(Modifier.height(30.dp)) {}
            }
        }
        busy?.let { m ->
            Surface(modifier = Modifier.align(Alignment.Center), shape = androidx.compose.foundation.shape.RoundedCornerShape(14.dp), tonalElevation = 6.dp, shadowElevation = 8.dp) {
                Row(Modifier.padding(horizontal = 20.dp, vertical = 16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    CircularProgressIndicator(strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
                    Text(m)
                }
            }
        }
        HtmlView(ToolkitIo.html(), bridge, Modifier.size(1.dp), overview = false, resolver = { n -> store[n] }, zoomable = false) { eng.web = it }
    }
}

// ------------------------------------------------------------------ OCR

private object Ocr {
    fun prepare(ctx: Context): String {
        val root = File(ctx.filesDir, "tess")
        val dir = File(root, "tessdata").also { it.mkdirs() }
        ctx.assets.list("tessdata")?.forEach { n ->
            val f = File(dir, n)
            if (!f.exists() || f.length() == 0L) {
                ctx.assets.open("tessdata/$n").use { i -> f.outputStream().use { o -> i.copyTo(o) } }
            }
        }
        return root.absolutePath
    }

    fun bitmapOf(raw: ByteArray, maxSide: Int = 3200): Bitmap {
        val prepared = prepareImage(raw, 12000)
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(prepared, 0, prepared.size, o)
        var ss = 1
        while (maxOf(o.outWidth, o.outHeight) / ss > maxSide) ss *= 2
        return BitmapFactory.decodeByteArray(prepared, 0, prepared.size, BitmapFactory.Options().apply { inSampleSize = ss; inPreferredConfig = Bitmap.Config.ARGB_8888 })
            ?: throw IllegalStateException("Rasm formati noto'g'ri")
    }
}

@Composable
fun OcrScreen(onBack: () -> Unit, save: SaveFn, toast: (String) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var lang by remember { mutableStateOf("uzb+eng") }
    var text by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf<String?>(null) }
    var camFile by remember { mutableStateOf<File?>(null) }
    BackHandler(enabled = true) { onBack() }

    fun recognize(items: List<() -> ByteArray>) {
        scope.launch {
            busy = "Til modeli yuklanmoqda..."
            try {
                val out = withContext(Dispatchers.Default) {
                    val dir = Ocr.prepare(ctx)
                    val tess = TessBaseAPI()
                    try {
                        if (!tess.init(dir, lang)) throw IllegalStateException("Til modelini yuklab bo'lmadi")
                        val sb = StringBuilder()
                        items.forEachIndexed { i, get ->
                            withContext(Dispatchers.Main) { busy = "Matn o'qilmoqda... ${i + 1}/${items.size}" }
                            val bmp = Ocr.bitmapOf(get())
                            tess.setImage(bmp)
                            val t = (tess.getUTF8Text() ?: "").trim()
                            bmp.recycle()
                            if (items.size > 1) sb.append("--- ${i + 1}-rasm ---\n")
                            sb.append(t).append("\n\n")
                        }
                        sb.toString().trim()
                    } finally {
                        tess.recycle()
                    }
                }
                text = if (text.isBlank()) out else text.trimEnd() + "\n\n" + out
                busy = null
                if (out.isBlank()) toast("Matn topilmadi. Rasm aniqroq yoki til boshqacha bo'lishi mumkin.")
            } catch (e: Throwable) {
                busy = null
                toast("Matnni o'qib bo'lmadi: ${e.message}")
            }
        }
    }

    val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { list ->
        if (list.isNotEmpty()) recognize(list.map { u -> { readUri(ctx, u) } })
    }
    val cam = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val f = camFile
        if (ok && f != null) recognize(listOf({ try { f.readBytes() } finally { f.delete() } }))
    }

    androidx.compose.foundation.layout.Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize()) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = onBack) { Text("←") }
                Text("Rasmdan matn", fontSize = 20.sp, fontWeight = androidx.compose.ui.text.font.FontWeight.Bold)
            }
            Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 6.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Panel("Til", "To'g'ri tilni tanlang, aniqlik shunga bog'liq.") {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(lang == "uzb+eng", { lang = "uzb+eng" }, label = { Text("Lotin") })
                        FilterChip(lang == "uzb_cyrl+rus", { lang = "uzb_cyrl+rus" }, label = { Text("Kirill") })
                        FilterChip(lang == "uzb+uzb_cyrl+rus+eng", { lang = "uzb+uzb_cyrl+rus+eng" }, label = { Text("Hammasi") })
                    }
                }
                Panel("Rasm", "Hujjat tekis va yorug' joyda olingan bo'lsa, natija yaxshi chiqadi. Internet kerak emas.") {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(enabled = busy == null, onClick = { pick.launch(arrayOf("image/*")) }) { Text("Rasm tanlash") }
                        OutlinedButton(enabled = busy == null, onClick = {
                            val f = File(ctx.cacheDir, "scan/ocr_${System.currentTimeMillis()}.jpg").also { it.parentFile?.mkdirs() }
                            camFile = f
                            cam.launch(FileProvider.getUriForFile(ctx, Share.AUTHORITY, f))
                        }) { Text("Suratga olish") }
                    }
                }
                OutlinedTextField(text, { text = it }, label = { Text("Natija (tahrirlash mumkin)") }, modifier = Modifier.fillMaxWidth().height(260.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(enabled = text.isNotBlank(), onClick = {
                        (ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("matn", text))
                        toast("Nusxalandi")
                    }) { Text("Nusxalash") }
                    OutlinedButton(enabled = text.isNotBlank(), onClick = { save("txt", "Matn.txt", text.toByteArray(Charsets.UTF_8)) }) { Text("TXT") }
                    OutlinedButton(enabled = text.isNotBlank(), onClick = { save("docx", "Matn.docx", Writers.docx(text, false, false, false)) }) { Text("Word") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(enabled = text.isNotBlank(), onClick = { Share.sendBytes(ctx, text.toByteArray(Charsets.UTF_8), "Matn.txt") }) { Text("Yuborish") }
                    TextButton(enabled = text.isNotEmpty(), onClick = { text = "" }) { Text("Tozalash") }
                }
                Row(Modifier.height(30.dp)) {}
            }
        }
        busy?.let { m ->
            Surface(modifier = Modifier.align(Alignment.Center), shape = androidx.compose.foundation.shape.RoundedCornerShape(14.dp), tonalElevation = 6.dp, shadowElevation = 8.dp) {
                Row(Modifier.padding(horizontal = 20.dp, vertical = 16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    CircularProgressIndicator(strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
                    Text(m)
                }
            }
        }
    }
}
