package uz.hujjat.app

import android.content.Context
import android.print.PrintManager
import android.webkit.WebView
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.json.JSONTokener

private fun WebView.js(code: String) = evaluateJavascript(code, null)
private fun qs(s: String) = JSONObject.quote(s)

private val NUM_FORMATS = listOf(
    "Umumiy" to "General",
    "Butun son (0)" to "0",
    "2 xonali (0.00)" to "0.00",
    "Ming ajratgich (1 234.00)" to "#,##0.00",
    "Foiz (0%)" to "0%",
    "Foiz (0.00%)" to "0.00%",
    "Pul (so'm)" to "#,##0 \"so'm\"",
    "Sana (kk.oo.yyyy)" to "dd.mm.yyyy",
    "Vaqt (ss:dd)" to "hh:mm",
    "Matn" to "@"
)

@Composable
fun ExcelScreen(doc: Loaded, c: Content.Xlsx, onBack: () -> Unit, save: SaveFn, toast: (String) -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var web by remember { mutableStateOf<WebView?>(null) }
    var tab by remember { mutableStateOf(0) }
    var sel by remember { mutableStateOf(JSONObject()) }
    var sheets by remember { mutableStateOf(listOf<String>()) }
    var active by remember { mutableStateOf(0) }
    var dirty by remember { mutableStateOf(false) }
    var formula by remember { mutableStateOf("") }
    var dlg by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var range by remember { mutableStateOf(false) }
    var filterJson by remember { mutableStateOf(JSONObject()) }
    val focus = remember { FocusRequester() }

    val bridge = remember {
        JsBridge { type, data ->
            when (type) {
                "sel" -> try {
                    val o = JSONObject(data)
                    sel = o
                    formula = o.optString("raw", "")
                } catch (_: Exception) {}
                "sheets" -> try {
                    val o = JSONObject(data)
                    val a = o.getJSONArray("names")
                    sheets = (0 until a.length()).map { a.getString(it) }
                    active = o.optInt("active", 0)
                } catch (_: Exception) {}
                "dirty" -> dirty = true
                "toast" -> toast(data)
                "error" -> toast("Excel faylini ochishda xatolik: $data")
                "fx" -> { formula = data; try { focus.requestFocus() } catch (_: Exception) {} }
                "edit" -> try { focus.requestFocus() } catch (_: Exception) {}
            }
        }
    }

    val outName = doc.name.substringBeforeLast('.').ifBlank { "jadval" } + ".xlsx"

    fun regenerate(done: (ByteArray) -> Unit) {
        val w = web ?: return
        busy = true
        w.evaluateJavascript("buildParts()") { r ->
            scope.launch {
                try {
                    val json = JSONTokener(r).nextValue() as String
                    val changed = JSONObject(json).optBoolean("changed", false)
                    val bytes = if (!changed) c.bytes else withContext(Dispatchers.IO) { XlsxIo.apply(c.bytes, json) }
                    done(bytes)
                } catch (e: Exception) {
                    toast("Saqlashda xatolik: ${e.message}")
                } finally {
                    busy = false
                }
            }
        }
    }

    fun st(k: String) = sel.optJSONObject("sty")?.optBoolean(k, false) ?: false
    fun x(op: String, v: String? = null) { web?.js(if (v == null) "xstyle('$op')" else "xstyle('$op',${qs(v)})") }

    Column(Modifier.fillMaxSize()) {
        Surface(tonalElevation = 3.dp) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextButton(onClick = onBack) { Text("←") }
                Text(
                    doc.name + if (dirty) " •" else "",
                    modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis
                )
                TextButton(enabled = !busy, onClick = {
                    regenerate { b -> save("xlsx", outName, b); dirty = false }
                }) { Text("Saqlash") }
                TextButton(enabled = !busy, onClick = {
                    if (!dirty && doc.uri != null) Share.send(ctx, doc.uri, doc.name)
                    else regenerate { b -> Share.sendBytes(ctx, b, outName) }
                }) { Text("Yuborish") }
            }
        }

        Ribbon(listOf("Bosh", "Formulalar", "Jadval", "Ko'rish"), tab, { tab = it }) {
            when (tab) {
                0 -> {
                    RBtn("↶") { web?.js("undo()") }
                    RBtn("↷") { web?.js("redo()") }
                    RSep()
                    RMenu(
                        (sel.optJSONObject("sty")?.optString("font", "Shrift") ?: "Shrift").ifBlank { "Shrift" }.take(9),
                        listOf("Calibri", "Arial", "Times New Roman", "Cambria", "Georgia", "Verdana", "Courier New", "Roboto")
                    ) { x("font", it) }
                    RMenu(
                        (sel.optJSONObject("sty")?.optDouble("sz", 11.0) ?: 11.0).toInt().toString(),
                        listOf(8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72).map { it.toString() }
                    ) { x("sz", it) }
                    RBtn("A+") { x("szup") }
                    RBtn("A−") { x("szdn") }
                    RSep()
                    RBtn("B", st("b"), bold = true) { x("b") }
                    RBtn("I", st("i")) { x("i") }
                    RBtn("U", st("u")) { x("u") }
                    RBtn("S", st("s")) { x("s") }
                    RBtn("A", color = Color(0xFFC00000)) { dlg = "color" }
                    RBtn("▮", color = Color(0xFFD4A900)) { dlg = "fill" }
                    RSep()
                    RBtn("⇤") { x("halign", "left") }
                    RBtn("↔") { x("halign", "center") }
                    RBtn("⇥") { x("halign", "right") }
                    RBtn("↵ Qator", st("wrap")) { x("wrap") }
                    RBtn("⊞ Birlash", sel.optBoolean("merged", false)) { web?.js("xstyle('merge')") }
                    RSep()
                    RMenu("Format", NUM_FORMATS.map { it.first }) { name ->
                        val code = NUM_FORMATS.firstOrNull { it.first == name }?.second ?: "General"
                        x("numfmt", code)
                    }
                    RMenu("Chegara", listOf("Hammasi", "Tashqi", "Qalin tashqi", "Pastki", "Yuqori", "Chap", "O'ng", "Chegarasiz")) { n ->
                        val v = when (n) {
                            "Hammasi" -> "all"; "Tashqi" -> "outer"; "Qalin tashqi" -> "thick"; "Pastki" -> "bottom"
                            "Yuqori" -> "top"; "Chap" -> "left"; "O'ng" -> "right"; else -> "none"
                        }
                        x("border", v)
                    }
                    RSep()
                    RBtn("▦ Diapazon", range) { range = !range; web?.js("extend($range)") }
                    RBtn("⌫ Tozalash") { web?.js("clearSel()") }
                }
                1 -> {
                    RMenu("Σ Avto", listOf("SUM", "AVERAGE", "MIN", "MAX", "COUNT")) { web?.js("autoFn(${qs(it)})") }
                    RSep()
                    RMenu(
                        "fx Funksiya",
                        listOf(
                            "IF(shart; ha; yo'q)", "SUM(", "AVERAGE(", "ROUND(son; xona)", "SUMIF(diapazon; shart; yig'indi)",
                            "COUNTIF(diapazon; shart)", "VLOOKUP(kalit; jadval; ustun; 0)", "CONCATENATE(", "LEFT(matn; n)",
                            "RIGHT(matn; n)", "LEN(", "UPPER(", "LOWER(", "TODAY()", "DATE(yil; oy; kun)", "IFERROR(ifoda; xato)"
                        )
                    ) { f ->
                        val tmpl = "=" + f.substringBefore('(') + "("
                        formula = tmpl
                        try { focus.requestFocus() } catch (_: Exception) {}
                    }
                    RBtn("Formula satriga →") { try { focus.requestFocus() } catch (_: Exception) {} }
                }
                2 -> {
                    RBtn("＋ Qator") { web?.js("insDel('r','ins')") }
                    RBtn("－ Qator") { web?.js("insDel('r','del')") }
                    RBtn("＋ Ustun") { web?.js("insDel('c','ins')") }
                    RBtn("－ Ustun") { web?.js("insDel('c','del')") }
                    RSep()
                    RBtn("↕ Qator balandligi") { dlg = "rsize" }
                    RBtn("↔ Ustun eni") { dlg = "csize" }
                    RBtn("Avto-en") { web?.js("autoFit()") }
                    RMenu("Yashirish", listOf("Qatorni yashirish", "Ustunni yashirish", "Hammasini ko'rsatish")) {
                        when (it) {
                            "Qatorni yashirish" -> web?.js("hideSel('r',true)")
                            "Ustunni yashirish" -> web?.js("hideSel('c',true)")
                            else -> web?.js("showAll()")
                        }
                    }
                    RSep()
                    RBtn("A→Z") { web?.js("sortSel(true)") }
                    RBtn("Z→A") { web?.js("sortSel(false)") }
                    RBtn("⏷ Filtr") { web?.js("toggleFilterBtn()") }
                    RBtn("Ustun bo'yicha filtr") {
                        web?.evaluateJavascript("filterInfo()") { r ->
                            try {
                                val o = JSONObject(JSONTokener(r).nextValue() as String)
                                if (o.has("err")) toast(o.getString("err")) else { filterJson = o; dlg = "filter" }
                            } catch (_: Exception) { toast("Avval filtrni yoqing") }
                        }
                    }
                }
                else -> {
                    RBtn("🔍 Qidirish") { dlg = "find" }
                    RBtn("➜ Katakka o'tish") { dlg = "goto" }
                    RBtn("▦ To'r chiziqlari") { web?.js("toggleGrid()") }
                    RBtn("🖨 PDF / Bosma") {
                        val w = web
                        if (w != null) {
                            val pm = ctx.getSystemService(Context.PRINT_SERVICE) as PrintManager
                            pm.print(outName.removeSuffix(".xlsx"), w.createPrintDocumentAdapter(outName), null)
                        }
                    }
                }
            }
        }

        // formula satri
        Surface(color = MaterialTheme.colorScheme.surface) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box(
                    Modifier.widthIn(min = 56.dp)
                        .border(BorderStroke(1.dp, MaterialTheme.colorScheme.outline), RoundedCornerShape(6.dp))
                        .clickable { dlg = "goto" }
                        .padding(horizontal = 8.dp, vertical = 6.dp),
                    contentAlignment = Alignment.Center
                ) { Text(sel.optString("range", "").ifBlank { "—" }, fontSize = 13.sp, maxLines = 1) }
                Text("fx", color = MaterialTheme.colorScheme.primary, fontSize = 14.sp)
                Box(
                    Modifier.weight(1f)
                        .border(BorderStroke(1.dp, MaterialTheme.colorScheme.outline), RoundedCornerShape(6.dp))
                        .padding(horizontal = 8.dp, vertical = 7.dp)
                ) {
                    BasicTextField(
                        value = formula,
                        onValueChange = { formula = it },
                        singleLine = true,
                        textStyle = TextStyle(fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface),
                        cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                        keyboardActions = KeyboardActions(onDone = { web?.js("setCell(${qs(formula)})") }),
                        modifier = Modifier.fillMaxWidth().focusRequester(focus)
                    )
                }
                Button(onClick = { web?.js("setCell(${qs(formula)})") }, contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp, vertical = 4.dp)) { Text("✓") }
            }
        }

        Box(Modifier.weight(1f).fillMaxWidth()) {
            HtmlView(c.html, bridge, Modifier.fillMaxSize(), overview = false) { web = it }
        }

        // varaq tablari
        Surface(tonalElevation = 2.dp) {
            Row(
                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 6.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                sheets.forEachIndexed { i, nm ->
                    Box(
                        Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (i == active) MaterialTheme.colorScheme.primary.copy(alpha = 0.18f) else Color.Transparent)
                            .clickable { web?.js("selectSheet($i)") }
                            .padding(horizontal = 14.dp, vertical = 8.dp)
                    ) {
                        Text(nm, fontSize = 13.sp, maxLines = 1, color = if (i == active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface)
                    }
                }
            }
        }
    }

    when (dlg) {
        "color" -> ColorDialog("Matn rangi", { x("color", it); dlg = "" }) { dlg = "" }
        "fill" -> ColorDialog("To'ldirish rangi", { x("fill", it); dlg = "" }, onNone = { x("fill", ""); dlg = "" }) { dlg = "" }
        "rsize", "csize" -> {
            val isRow = dlg == "rsize"
            var a by remember { mutableStateOf(if (isRow) "20" else "12") }
            AlertDialog(
                onDismissRequest = { dlg = "" },
                title = { Text(if (isRow) "Qator balandligi (pt)" else "Ustun eni (belgi)") },
                text = { OutlinedTextField(a, { a = it.filter { ch -> ch.isDigit() || ch == '.' } }, singleLine = true) },
                confirmButton = { Button(onClick = { web?.js("setSize('${if (isRow) "r" else "c"}',${qs(a)})"); dlg = "" }) { Text("Qo'llash") } },
                dismissButton = { TextButton(onClick = { dlg = "" }) { Text("Bekor") } }
            )
        }
        "filter" -> {
            val arr = filterJson.optJSONArray("vals")
            val items = remember(filterJson) { (0 until (arr?.length() ?: 0)).map { i -> val v = arr!!.getJSONObject(i); Triple(v.getString("t"), v.getInt("n"), v.getBoolean("on")) } }
            val on = remember(filterJson) { mutableStateOf(items.filter { it.third }.map { it.first }.toSet()) }
            var q by remember { mutableStateOf("") }
            AlertDialog(
                onDismissRequest = { dlg = "" },
                title = { Text("Filtr: ${filterJson.optString("name")} ustuni") },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        OutlinedTextField(q, { q = it }, singleLine = true, label = { Text("Qidirish") })
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            TextButton(onClick = { on.value = items.map { it.first }.toSet() }) { Text("Hammasi") }
                            TextButton(onClick = { on.value = emptySet() }) { Text("Hech biri") }
                        }
                        Column(Modifier.heightIn(max = 280.dp).verticalScroll(rememberScrollState())) {
                            items.filter { it.first.contains(q, ignoreCase = true) }.forEach { (t, n, _) ->
                                Row(
                                    Modifier.fillMaxWidth().clickable { on.value = if (t in on.value) on.value - t else on.value + t },
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Checkbox(t in on.value, { on.value = if (it) on.value + t else on.value - t })
                                    Text((if (t.isEmpty()) "(bo'sh)" else t) + "  ($n)", fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                            }
                        }
                    }
                },
                confirmButton = {
                    Button(onClick = {
                        val ex = org.json.JSONArray(); items.forEach { if (it.first !in on.value) ex.put(it.first) }
                        web?.js("applyFilter(${qs(ex.toString())})"); dlg = ""
                    }) { Text("Qo'llash") }
                },
                dismissButton = { TextButton(onClick = { dlg = "" }) { Text("Bekor") } }
            )
        }
        "goto" -> {
            var a by remember { mutableStateOf("") }
            AlertDialog(
                onDismissRequest = { dlg = "" },
                title = { Text("Katakka o'tish") },
                text = { OutlinedTextField(a, { a = it.uppercase() }, singleLine = true, label = { Text("Masalan: B12") }) },
                confirmButton = { Button(onClick = { web?.js("gotoRef(${qs(a)})"); dlg = "" }) { Text("O'tish") } },
                dismissButton = { TextButton(onClick = { dlg = "" }) { Text("Bekor") } }
            )
        }
        "find" -> {
            var a by remember { mutableStateOf("") }
            AlertDialog(
                onDismissRequest = { dlg = "" },
                title = { Text("Qidirish") },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(a, { a = it }, singleLine = true, label = { Text("Matn") })
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(onClick = { web?.js("findText(${qs(a)},true)") }) { Text("◀ Oldingi") }
                            OutlinedButton(onClick = { web?.js("findText(${qs(a)},false)") }) { Text("Keyingi ▶") }
                        }
                    }
                },
                confirmButton = { TextButton(onClick = { dlg = "" }) { Text("Yopish") } }
            )
        }
    }
}

