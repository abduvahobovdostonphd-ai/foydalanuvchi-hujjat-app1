package uz.hujjat.app

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import org.xmlpull.v1.XmlPullParser
import org.xmlpull.v1.XmlPullParserFactory
import java.io.ByteArrayInputStream
import java.util.zip.ZipInputStream

sealed interface Content {
    data class Text(val text: String) : Content
    data class Table(val rows: List<List<String>>) : Content
    data class Slides(val slides: List<String>) : Content
    data class Pdf(val holder: PdfHolder) : Content
    class Docx(val bytes: ByteArray, val html: String) : Content
    class Xlsx(val bytes: ByteArray, val html: String) : Content
    class Pptx(val bytes: ByteArray, val html: String, val media: Map<String, ByteArray>) : Content
}

/** uri: faylning asl manzili. Yangi (hali saqlanmagan) hujjatda null. */
data class Loaded(val name: String, val content: Content, val uri: Uri?)

/**
 * Fayllarni ichki ko'rinishga o'giradi. Hech qanday tashqi kutubxona va internet ishlatilmaydi.
 * DOCX/XLSX/PPTX/ODT/ODS/ODP fayllari ZIP ichidagi XML'dan o'qiladi.
 * Eski ikkilik formatlar (.doc, .xls, .ppt) hozircha qo'llab-quvvatlanmaydi.
 */
object Parsers {

    private const val MAX_TEXT_BYTES = 5 * 1024 * 1024
    private const val MAX_ROWS = 2000

    fun displayName(ctx: Context, uri: Uri): String {
        try {
            ctx.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val n = c.getString(0)
                    if (!n.isNullOrBlank()) return n
                }
            }
        } catch (_: Exception) {
        }
        return uri.lastPathSegment ?: "fayl"
    }

    fun load(ctx: Context, uri: Uri): Loaded {
        val name = displayName(ctx, uri)
        val ext = name.substringAfterLast('.', "").lowercase()
        val content: Content = when (ext) {
            "pdf" -> Content.Pdf(PdfHolder(ctx, uri))

            "docx", "dotx", "docm", "dotm", "doc", "dot", "rtf", "wri", "htm_doc" -> {
                Assets.ctx = ctx.applicationContext
                val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: throw IllegalStateException("Faylni ochib bo'lmadi.")
                val docx = wordPackage(bytes, ext)
                val pkg = try { readPackage(docx) } catch (e: Exception) {
                    throw IllegalStateException("Hujjat fayli buzilgan yoki formati noto'g'ri.")
                }
                Content.Docx(docx, DocxHtml(pkg).render())
            }

            "pptx", "ppsx", "pptm", "ppsm", "potx", "potm" -> {
                Assets.ctx = ctx.applicationContext
                val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: throw IllegalStateException("Faylni ochib bo'lmadi.")
                if (!(bytes.size > 2 && bytes[0] == 'P'.code.toByte() && bytes[1] == 'K'.code.toByte()))
                    throw IllegalStateException("Taqdimot fayli buzilgan yoki formati noto'g'ri.")
                val pkg = readPackage(bytes)
                if (!pkg.containsKey("ppt/presentation.xml")) throw IllegalStateException("Taqdimot fayli buzilgan: presentation.xml topilmadi.")
                Content.Pptx(bytes, PptxIo.html(pkg + (pkg["[Content_Types].xml"]?.let { mapOf("[Content_Types].xml" to it) } ?: emptyMap())), pkg.filterKeys { it.startsWith("ppt/media/") || it.startsWith("ppt/embeddings/") })
            }

            "xlsx", "xlsm", "xltx", "xltm" -> {
                Assets.ctx = ctx.applicationContext
                val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: throw IllegalStateException("Faylni ochib bo'lmadi.")
                if (!(bytes.size > 2 && bytes[0] == 'P'.code.toByte() && bytes[1] == 'K'.code.toByte()))
                    throw IllegalStateException("XLSX fayli buzilgan yoki formati noto'g'ri.")
                Content.Xlsx(bytes, XlsxIo.html(bytes))
            }

            "odt", "ott", "odp", "ods" -> {
                val files = readZip(ctx, uri) { it == "content.xml" }
                val xml = files["content.xml"] ?: throw IllegalStateException("Fayl buzilgan yoki bo'sh.")
                Content.Text(odfText(xml))
            }

            "csv", "tsv" -> {
                val lines = readPlain(ctx, uri).lineSequence().take(MAX_ROWS).toList()
                val sep = when {
                    ext == "tsv" -> '\t'
                    lines.firstOrNull()?.contains(';') == true -> ';'
                    else -> ','
                }
                Content.Table(lines.map { l -> l.split(sep).map { it.trim().trim('"') } })
            }

            "txt", "md", "json", "xml", "log", "html", "htm", "ini", "yaml", "yml" ->
                Content.Text(readPlain(ctx, uri))

            "xls", "xlt" -> {
                Assets.ctx = ctx.applicationContext
                val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: throw IllegalStateException("Faylni ochib bo'lmadi.")
                val ole = bytes.size > 8 && bytes[0] == 0xD0.toByte() && bytes[1] == 0xCF.toByte()
                val zip = bytes.size > 2 && bytes[0] == 'P'.code.toByte() && bytes[1] == 'K'.code.toByte()
                when {
                    ole -> Content.Xlsx(bytes, XlsxIo.htmlXls(bytes))
                    zip -> Content.Xlsx(bytes, XlsxIo.html(bytes))
                    else -> {
                        // aslida matn/HTML/CSV bo'lgan ".xls" fayllar
                        val txt = String(bytes, Charsets.UTF_8)
                        if (txt.trimStart().startsWith("<")) Content.Text(txt)
                        else {
                            val lines = txt.lineSequence().take(MAX_ROWS).toList()
                            val sep = if (lines.firstOrNull()?.contains('\t') == true) '\t' else if (lines.firstOrNull()?.contains(';') == true) ';' else ','
                            Content.Table(lines.map { l -> l.split(sep).map { it.trim().trim('"') } })
                        }
                    }
                }
            }

            "ppt", "pps", "pot" -> {
                Assets.ctx = ctx.applicationContext
                val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: throw IllegalStateException("Faylni ochib bo'lmadi.")
                if (!(bytes.size > 8 && bytes[0] == 0xD0.toByte() && bytes[1] == 0xCF.toByte()))
                    throw IllegalStateException("Bu eski PowerPoint (.$ext) fayli emas yoki buzilgan.")
                Content.Pptx(writePackage(linkedMapOf("docProps/_stub" to ByteArray(0))), PptxIo.htmlPpt(bytes), emptyMap())
            }

            else -> {
                // kengaytma noma'lum yoki yo'q: fayl ichiga qarab Word ekanini aniqlaymiz
                val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: throw IllegalStateException("Faylni ochib bo'lmadi.")
                val kind = Legacy.sniff(bytes)
                val wordOle = kind == "doc" && String(bytes, Charsets.UTF_16LE).contains("WordDocument")
                val wordZip = kind == "docx" && try { readPackage(bytes).containsKey("word/document.xml") } catch (e: Exception) { false }
                if (kind == "rtf" || kind == "html" || wordOle || wordZip) {
                    Assets.ctx = ctx.applicationContext
                    val docx = wordPackage(bytes, "docx")
                    Content.Docx(docx, DocxHtml(readPackage(docx)).render())
                } else throw IllegalStateException("\".$ext\" formati hozircha qo'llab-quvvatlanmaydi.")
            }
        }
        return Loaded(name, content, uri)
    }

    /** Word oilasidagi har qanday faylni (DOC/DOCX/RTF/HTML/XML/DOCM...) DOCX paketiga keltiradi. */
    fun wordPackage(bytes: ByteArray, ext: String): ByteArray {
        val kind = Legacy.sniff(bytes).ifEmpty {
            when (ext) { "rtf" -> "rtf"; "doc", "dot" -> "doc"; else -> "docx" }
        }
        return when (kind) {
            "rtf" -> Legacy.rtfToDocx(bytes)
            "doc" -> Legacy.docToDocx(bytes)
            "html", "xml" -> Legacy.markupToDocx(bytes)
            else -> {
                val pkg = try { readPackage(bytes) } catch (e: Exception) {
                    throw IllegalStateException("Fayl buzilgan yoki Word hujjati emas.")
                }
                if (pkg.containsKey("word/document.xml")) {
                    if (ext == "docm" || ext == "dotm" || pkg.keys.any { it.contains("vbaProject") }) Legacy.stripMacros(bytes) else bytes
                } else throw IllegalStateException("Bu fayl Word hujjati emas (word/document.xml topilmadi).")
            }
        }
    }

    fun size(ctx: Context, uri: Uri): Long {
        try {
            ctx.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { c ->
                if (c.moveToFirst() && !c.isNull(0)) return c.getLong(0)
            }
        } catch (_: Exception) {
        }
        return 0L
    }

    private fun readPlain(ctx: Context, uri: Uri): String {
        val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            ?: throw IllegalStateException("Faylni ochib bo'lmadi.")
        val cut = if (bytes.size > MAX_TEXT_BYTES) bytes.copyOf(MAX_TEXT_BYTES) else bytes
        return String(cut, Charsets.UTF_8)
    }

    private fun readZip(ctx: Context, uri: Uri, want: (String) -> Boolean): Map<String, ByteArray> {
        val out = LinkedHashMap<String, ByteArray>()
        val ins = ctx.contentResolver.openInputStream(uri)
            ?: throw IllegalStateException("Faylni ochib bo'lmadi.")
        ins.use { raw ->
            ZipInputStream(raw).use { zip ->
                var e = zip.nextEntry
                while (e != null) {
                    if (want(e.name)) out[e.name] = zip.readBytes()
                    e = zip.nextEntry
                }
            }
        }
        return out
    }

    private fun parser(bytes: ByteArray): XmlPullParser {
        val f = XmlPullParserFactory.newInstance()
        f.isNamespaceAware = true
        val p = f.newPullParser()
        p.setInput(ByteArrayInputStream(bytes), null)
        return p
    }

    /** Word va PowerPoint: <p> abzaslar ichidagi <t> matnlari. */
    fun ooxmlText(bytes: ByteArray): String {
        val p = parser(bytes)
        val sb = StringBuilder()
        var inT = false
        var ev = p.eventType
        while (ev != XmlPullParser.END_DOCUMENT) {
            if (ev == XmlPullParser.START_TAG) {
                when (p.name) {
                    "t" -> inT = true
                    "tab" -> sb.append('\t')
                    "br" -> sb.append('\n')
                }
            } else if (ev == XmlPullParser.TEXT) {
                if (inT) sb.append(p.text)
            } else if (ev == XmlPullParser.END_TAG) {
                when (p.name) {
                    "t" -> inT = false
                    "p" -> sb.append('\n')
                }
            }
            ev = p.next()
        }
        return sb.toString().trim()
    }

    /** OpenDocument: <text:p> va <text:h> ichidagi matn. */
    fun odfText(bytes: ByteArray): String {
        val p = parser(bytes)
        val sb = StringBuilder()
        var inPara = 0
        var ev = p.eventType
        while (ev != XmlPullParser.END_DOCUMENT) {
            if (ev == XmlPullParser.START_TAG) {
                when (p.name) {
                    "p", "h" -> inPara++
                    "line-break" -> sb.append('\n')
                    "tab" -> sb.append('\t')
                    "s" -> sb.append(' ')
                }
            } else if (ev == XmlPullParser.TEXT) {
                if (inPara > 0) sb.append(p.text)
            } else if (ev == XmlPullParser.END_TAG) {
                if (p.name == "p" || p.name == "h") {
                    if (inPara > 0) inPara--
                    sb.append('\n')
                }
            }
            ev = p.next()
        }
        return sb.toString().trim()
    }

    private fun sharedStrings(bytes: ByteArray): List<String> {
        val p = parser(bytes)
        val list = ArrayList<String>()
        val cur = StringBuilder()
        var inT = false
        var ev = p.eventType
        while (ev != XmlPullParser.END_DOCUMENT) {
            if (ev == XmlPullParser.START_TAG) {
                when (p.name) {
                    "si" -> cur.setLength(0)
                    "t" -> inT = true
                }
            } else if (ev == XmlPullParser.TEXT) {
                if (inT) cur.append(p.text)
            } else if (ev == XmlPullParser.END_TAG) {
                when (p.name) {
                    "t" -> inT = false
                    "si" -> list.add(cur.toString())
                }
            }
            ev = p.next()
        }
        return list
    }

    private fun colIndex(ref: String): Int {
        var n = 0
        for (ch in ref) {
            if (ch.isLetter()) n = n * 26 + (ch.uppercaseChar() - 'A' + 1)
        }
        return (n - 1).coerceAtLeast(0)
    }

    private fun sheetRows(bytes: ByteArray, shared: List<String>): List<List<String>> {
        val p = parser(bytes)
        val rows = ArrayList<List<String>>()
        var row: ArrayList<String>? = null
        var ref = ""
        var type = ""
        var inV = false
        var inT = false
        val cell = StringBuilder()
        var ev = p.eventType
        while (ev != XmlPullParser.END_DOCUMENT && rows.size < MAX_ROWS) {
            if (ev == XmlPullParser.START_TAG) {
                when (p.name) {
                    "row" -> row = ArrayList()
                    "c" -> {
                        ref = p.getAttributeValue(null, "r") ?: ""
                        type = p.getAttributeValue(null, "t") ?: ""
                        cell.setLength(0)
                    }
                    "v" -> inV = true
                    "t" -> inT = true
                }
            } else if (ev == XmlPullParser.TEXT) {
                if (inV || inT) cell.append(p.text)
            } else if (ev == XmlPullParser.END_TAG) {
                when (p.name) {
                    "v" -> inV = false
                    "t" -> inT = false
                    "c" -> {
                        val r = row
                        if (r != null) {
                            val col = colIndex(ref)
                            while (r.size < col) r.add("")
                            val raw = cell.toString()
                            val value = if (type == "s") {
                                val idx = raw.trim().toIntOrNull() ?: -1
                                if (idx >= 0 && idx < shared.size) shared[idx] else ""
                            } else raw
                            r.add(value)
                        }
                    }
                    "row" -> {
                        row?.let { rows.add(it) }
                        row = null
                    }
                }
            }
            ev = p.next()
        }
        return rows
    }
}
