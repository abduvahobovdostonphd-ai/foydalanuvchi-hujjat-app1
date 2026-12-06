package uz.hujjat.app

import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/** Oddiy DOCX va XLSX fayllarini yozish (tashqi kutubxonasiz). */
object Writers {
    private const val XML = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"

    private fun esc(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    private fun zip(entries: List<Pair<String, String>>): ByteArray {
        val bo = ByteArrayOutputStream()
        ZipOutputStream(bo).use { z ->
            for ((name, content) in entries) {
                z.putNextEntry(ZipEntry(name))
                z.write(content.toByteArray(Charsets.UTF_8))
                z.closeEntry()
            }
        }
        return bo.toByteArray()
    }

    fun docx(text: String, bold: Boolean, italic: Boolean, underline: Boolean): ByteArray {
        val rpr = buildString {
            if (bold) append("<w:b/>")
            if (italic) append("<w:i/>")
            if (underline) append("<w:u w:val=\"single\"/>")
        }
        val rprXml = if (rpr.isEmpty()) "" else "<w:rPr>$rpr</w:rPr>"
        val paras = text.split('\n').joinToString("") { line ->
            "<w:p><w:r>$rprXml<w:t xml:space=\"preserve\">${esc(line)}</w:t></w:r></w:p>"
        }
        val types = XML + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
            "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>" +
            "<Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
            "<Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/>" +
            "</Types>"
        val rels = XML + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
            "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/>" +
            "</Relationships>"
        val doc = XML + "<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body>" +
            paras + "<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/><w:pgMar w:top=\"1440\" w:right=\"1440\" w:bottom=\"1440\" w:left=\"1440\" w:header=\"708\" w:footer=\"708\" w:gutter=\"0\"/></w:sectPr></w:body></w:document>"
        return zip(listOf("[Content_Types].xml" to types, "_rels/.rels" to rels, "word/document.xml" to doc))
    }

    fun xlsx(grid: List<List<String>>, eval: (String) -> String): ByteArray {
        val sb = StringBuilder()
        for (r in grid.indices) {
            val cells = StringBuilder()
            for (c in grid[r].indices) {
                val raw = grid[r][c]
                if (raw.isEmpty()) continue
                val ref = Sheet.ref(r, c)
                if (raw.startsWith("=")) {
                    val v = eval(raw)
                    val f = esc(raw.substring(1))
                    if (v.toDoubleOrNull() != null) cells.append("<c r=\"$ref\"><f>$f</f><v>$v</v></c>")
                    else cells.append("<c r=\"$ref\" t=\"str\"><f>$f</f><v>${esc(v)}</v></c>")
                } else {
                    val n = raw.replace(',', '.')
                    val isNum = n.toDoubleOrNull() != null && !raw.contains(' ') &&
                        !(raw.length > 1 && raw.startsWith("0") && !raw.startsWith("0.") && !raw.startsWith("0,"))
                    if (isNum) cells.append("<c r=\"$ref\"><v>$n</v></c>")
                    else cells.append("<c r=\"$ref\" t=\"inlineStr\"><is><t xml:space=\"preserve\">${esc(raw)}</t></is></c>")
                }
            }
            if (cells.isNotEmpty()) sb.append("<row r=\"${r + 1}\">").append(cells).append("</row>")
        }
        val ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
        val types = XML + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
            "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>" +
            "<Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
            "<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>" +
            "<Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>" +
            "</Types>"
        val rels = XML + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
            "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/>" +
            "</Relationships>"
        val wb = XML + "<workbook xmlns=\"$ns\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">" +
            "<sheets><sheet name=\"Sheet1\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>"
        val wbRels = XML + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
            "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/>" +
            "</Relationships>"
        val sheet = XML + "<worksheet xmlns=\"$ns\"><sheetData>$sb</sheetData></worksheet>"
        return zip(
            listOf(
                "[Content_Types].xml" to types,
                "_rels/.rels" to rels,
                "xl/workbook.xml" to wb,
                "xl/_rels/workbook.xml.rels" to wbRels,
                "xl/worksheets/sheet1.xml" to sheet
            )
        )
    }
}

/** Bo'sh XLSX (yangi jadval) uchun minimal, lekin to'liq paket. */
object BlankXlsx {
    private const val X = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n"
    private const val NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    fun bytes(): ByteArray {
        val types = X + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
            "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>" +
            "<Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
            "<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>" +
            "<Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>" +
            "<Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/></Types>"
        val rels = X + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
            "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>"
        val wb = X + "<workbook xmlns=\"$NS\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">" +
            "<sheets><sheet name=\"Sheet1\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>"
        val wbRels = X + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
            "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/>" +
            "<Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/></Relationships>"
        val sheet = X + "<worksheet xmlns=\"$NS\"><dimension ref=\"A1\"/><sheetViews><sheetView workbookViewId=\"0\"/></sheetViews>" +
            "<sheetFormatPr defaultRowHeight=\"15\"/><sheetData/></worksheet>"
        val styles = X + "<styleSheet xmlns=\"$NS\">" +
            "<fonts count=\"1\"><font><sz val=\"11\"/><color theme=\"1\"/><name val=\"Calibri\"/><family val=\"2\"/></font></fonts>" +
            "<fills count=\"2\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill></fills>" +
            "<borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders>" +
            "<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>" +
            "<cellXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/></cellXfs>" +
            "<cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>"
        return writePackage(linkedMapOf(
            "[Content_Types].xml" to types.toByteArray(),
            "_rels/.rels" to rels.toByteArray(),
            "xl/workbook.xml" to wb.toByteArray(),
            "xl/_rels/workbook.xml.rels" to wbRels.toByteArray(),
            "xl/worksheets/sheet1.xml" to sheet.toByteArray(),
            "xl/styles.xml" to styles.toByteArray()
        ))
    }
}

/** XLSX paketini WebView uchun JSON'ga o'giradi va saqlashda yangilangan qismlarni joyiga qo'yadi. */
object XlsxIo {
    fun html(bytes: ByteArray): String {
        Assets.text("excel.js") // mavjudligini tekshiradi
        val pkg = readPackage(bytes)
        val parts = org.json.JSONObject()
        val media = org.json.JSONObject()
        for ((k, v) in pkg) {
            val want = k == "xl/workbook.xml" || k == "xl/_rels/workbook.xml.rels" || k == "xl/styles.xml" ||
                k == "xl/sharedStrings.xml" || k == "xl/theme/theme1.xml" ||
                (k.startsWith("xl/worksheets/") && (k.endsWith(".xml") || k.endsWith(".xml.rels")) ) ||
                (k.startsWith("xl/drawings/") && (k.endsWith(".xml") || k.endsWith(".xml.rels"))) ||
                (k.startsWith("xl/charts/chart") && k.endsWith(".xml"))
            if (want) parts.put(k, String(v, Charsets.UTF_8))
            else if (k.startsWith("xl/media/") && v.size < 6_000_000) {
                val mt = when (k.substringAfterLast('.', "").lowercase()) {
                    "png" -> "image/png"; "jpg", "jpeg" -> "image/jpeg"; "gif" -> "image/gif"; "svg" -> "image/svg+xml"; else -> null
                }
                if (mt != null) media.put(k, "data:$mt;base64," + android.util.Base64.encodeToString(v, android.util.Base64.NO_WRAP))
            }
        }
        if (!parts.has("xl/workbook.xml")) throw IllegalStateException("XLSX fayli buzilgan: workbook.xml topilmadi.")
        val data = org.json.JSONObject().put("parts", parts).put("media", media).toString()
        return "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, minimum-scale=0.25, maximum-scale=8, user-scalable=yes\">" +
            "<meta name=\"color-scheme\" content=\"light\"><style>" + Assets.text("excel.css") + "</style><style id=\"xs\"></style></head>" +
            "<body><div id=\"wrap\"></div><script>window.XDATA=" + data + ";</script><script>" + Assets.text("excel.js") + "</script></body></html>"
    }

    /** Eski .xls (BIFF8): JS tomonda xlsx qismlariga aylantiriladi. */
    fun htmlXls(bytes: ByteArray): String {
        Assets.text("xls.js")
        val b64 = android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
        return "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" +
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, minimum-scale=0.25, maximum-scale=8, user-scalable=yes\">" +
            "<meta name=\"color-scheme\" content=\"light\"><style>" + Assets.text("excel.css") + "</style><style id=\"xs\"></style></head>" +
            "<body><div id=\"wrap\"></div><script>window.XLSB64=\"" + b64 + "\";</script><script>" + Assets.text("xls.js") +
            "</script><script>" + Assets.text("excel.js") + "</script></body></html>"
    }

    fun apply(orig: ByteArray, changes: String): ByteArray {
        val o = org.json.JSONObject(changes)
        val parts = o.getJSONObject("parts")
        if (o.optBoolean("full", false)) {
            val out = LinkedHashMap<String, ByteArray>()
            val ks = parts.keys()
            while (ks.hasNext()) { val n = ks.next(); out[n] = parts.getString(n).toByteArray(Charsets.UTF_8) }
            return writePackage(out)
        }
        val pkg = readPackage(orig)
        val out = LinkedHashMap<String, ByteArray>()
        val macro = pkg.keys.any { it.contains("vbaProject") }
        for ((k, v) in pkg) {
            if (k == "xl/calcChain.xml" || k.contains("vbaProject")) continue
            when (k) {
                "[Content_Types].xml" -> {
                    var x = String(v, Charsets.UTF_8)
                    x = x.replace(Regex("<Override[^>]*calcChain[^>]*/>"), "")
                    x = x.replace(Regex("<Override[^>]*vbaProject[^>]*/>"), "")
                    x = x.replace(Regex("<Default[^>]*vbaProject[^>]*/>"), "")
                    val main = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"
                    x = x.replace("application/vnd.ms-excel.sheet.macroEnabled.main+xml", main)
                    x = x.replace("application/vnd.openxmlformats-officedocument.spreadsheetml.template.main+xml", main)
                    x = x.replace("application/vnd.ms-excel.template.macroEnabled.main+xml", main)
                    out[k] = x.toByteArray()
                }
                "xl/_rels/workbook.xml.rels" -> {
                    var x = String(v, Charsets.UTF_8)
                    x = x.replace(Regex("<Relationship [^>]*calcChain[^>]*/>"), "")
                    if (macro) x = x.replace(Regex("<Relationship [^>]*vbaProject[^>]*/>"), "")
                    out[k] = x.toByteArray()
                }
                else -> out[k] = v
            }
        }
        val it = parts.keys()
        while (it.hasNext()) {
            val name = it.next()
            out[name] = parts.getString(name).toByteArray(Charsets.UTF_8)
        }
        return writePackage(out)
    }
}
