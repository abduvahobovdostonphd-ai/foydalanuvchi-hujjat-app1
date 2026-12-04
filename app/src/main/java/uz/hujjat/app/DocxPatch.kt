package uz.hujjat.app

import org.json.JSONArray
import org.json.JSONObject
import android.util.Base64
import javax.xml.transform.OutputKeys
import javax.xml.transform.TransformerFactory
import javax.xml.transform.dom.DOMSource
import javax.xml.transform.stream.StreamResult

/**
 * Tahrirlangan hujjatni asl DOCX paketiga qaytarib yozadi.
 * Faqat word/document.xml ning tanasi qayta quriladi. Uslublar (styles), raqamlash,
 * sarlavha/pastlik, mavzu, sozlamalar va boshqa qismlar o'zgarishsiz qoladi.
 */
object DocxPatch {

    private val PPR_ORDER = listOf(
        "pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl", "numPr",
        "suppressLineNumbers", "pBdr", "shd", "tabs", "suppressAutoHyphens", "kinsoku", "wordWrap",
        "overflowPunct", "topLinePunct", "autoSpaceDE", "autoSpaceDN", "bidi", "adjustRightInd",
        "snapToGrid", "spacing", "ind", "contextualSpacing", "mirrorIndents", "suppressOverlap", "jc",
        "textDirection", "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle", "rPr",
        "sectPr", "pPrChange"
    )

    private class Ctx(
        val stylesXml: String,
        var relCounter: Int = 0
    ) {
        val rels = StringBuilder()
        val media = LinkedHashMap<String, ByteArray>()
        val exts = HashSet<String>()
        var needBullet = false
        var needNum = false
        var imgCounter = 0
        var bulletId = 0
        var numberId = 0
        fun hasStyle(id: String) = stylesXml.contains("w:styleId=\"$id\"")
    }

    private fun esc(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")

    private fun elemString(e: org.w3c.dom.Element): String {
        val t = TransformerFactory.newInstance().newTransformer()
        t.setOutputProperty(OutputKeys.OMIT_XML_DECLARATION, "yes")
        val w = java.io.StringWriter()
        t.transform(DOMSource(e), StreamResult(w))
        return w.toString().replace(Regex(" xmlns(:\\w+)?=\"[^\"]*\""), "")
    }

    private fun pPr(p: JSONObject, ctx: Ctx): String {
        val parts = HashMap<String, String>()
        val orig = p.optString("ppr", "")
        if (orig.isNotEmpty()) {
            try {
                val root = parseXml(orig.toByteArray(Charsets.UTF_8)).documentElement
                for (k in root.elements()) parts[k.localName] = elemString(k)
            } catch (_: Exception) {
            }
        }
        parts.remove("pStyle")
        val ps = p.optString("ps", "")
        if (ps.isNotEmpty() && ps != "Normal" && ctx.hasStyle(ps)) parts["pStyle"] = "<w:pStyle w:val=\"${esc(ps)}\"/>"

        val numid = p.optString("numid", "")
        val ilvl = p.optString("ilvl", "0")
        when {
            numid == "new-bullet" -> { ctx.needBullet = true; parts["numPr"] = "@@BULLET@@$ilvl" }
            numid == "new-num" -> { ctx.needNum = true; parts["numPr"] = "@@NUM@@$ilvl" }
            numid.isNotEmpty() -> parts["numPr"] = "<w:numPr><w:ilvl w:val=\"$ilvl\"/><w:numId w:val=\"$numid\"/></w:numPr>"
            else -> parts.remove("numPr")
        }
        if (numid == "new-bullet" || numid == "new-num") {
            parts.remove("ind")
        }
        val jc = p.optString("jc", "left")
        if (jc == "left") parts.remove("jc") else parts["jc"] = "<w:jc w:val=\"$jc\"/>"

        val sb = StringBuilder()
        for (k in PPR_ORDER) parts[k]?.let { sb.append(it) }
        return if (sb.isEmpty()) "" else "<w:pPr>$sb</w:pPr>"
    }

    private fun rPr(f: JSONObject?): String {
        if (f == null) return ""
        val s = StringBuilder()
        val font = f.optString("font", "")
        if (font.isNotEmpty()) s.append("<w:rFonts w:ascii=\"${esc(font)}\" w:hAnsi=\"${esc(font)}\" w:cs=\"${esc(font)}\"/>")
        if (f.optInt("b") == 1) s.append("<w:b/><w:bCs/>")
        if (f.optInt("i") == 1) s.append("<w:i/><w:iCs/>")
        if (f.optInt("caps") == 1) s.append("<w:caps/>")
        if (f.optInt("s") == 1) s.append("<w:strike/>")
        val col = f.optString("color", "")
        if (col.isNotEmpty()) s.append("<w:color w:val=\"$col\"/>")
        val sz = f.optInt("sz", 0)
        if (sz > 0) s.append("<w:sz w:val=\"$sz\"/><w:szCs w:val=\"$sz\"/>")
        if (f.optInt("u") == 1) s.append("<w:u w:val=\"single\"/>")
        val hl = f.optString("hl", "")
        if (hl.isNotEmpty()) s.append("<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"$hl\"/>")
        when (f.optString("va", "")) {
            "super" -> s.append("<w:vertAlign w:val=\"superscript\"/>")
            "sub" -> s.append("<w:vertAlign w:val=\"subscript\"/>")
        }
        return if (s.isEmpty()) "" else "<w:rPr>$s</w:rPr>"
    }

    private fun textRuns(text: String, f: JSONObject?): String {
        val rp = rPr(f)
        val sb = StringBuilder()
        val buf = StringBuilder()
        fun flush() {
            if (buf.isNotEmpty()) {
                sb.append("<w:r>").append(rp).append("<w:t xml:space=\"preserve\">").append(esc(buf.toString())).append("</w:t></w:r>")
                buf.setLength(0)
            }
        }
        for (ch in text) {
            when (ch) {
                '\t' -> { flush(); sb.append("<w:r>").append(rp).append("<w:tab/></w:r>") }
                '\n' -> { flush(); sb.append("<w:r>").append(rp).append("<w:br/></w:r>") }
                '\r' -> {}
                '​' -> {}
                else -> buf.append(ch)
            }
        }
        flush()
        return sb.toString()
    }

    private fun imageRun(o: JSONObject, ctx: Ctx): String {
        val w = o.optInt("w", 100).coerceAtLeast(1)
        val h = o.optInt("h", 100).coerceAtLeast(1)
        val cx = w.toLong() * 9525L
        val cy = h.toLong() * 9525L
        var rid = o.optString("rid", "")
        if (rid.isEmpty()) {
            val data = o.optString("data", "")
            if (data.isEmpty()) return ""
            val ext = o.optString("ext", "png").lowercase().let { if (it == "jpg") "jpeg" else it }
            val bytes = Base64.decode(data, Base64.DEFAULT)
            val name = "hujjat_img_${++ctx.imgCounter}.$ext"
            ctx.media["word/media/$name"] = bytes
            ctx.exts.add(ext)
            rid = "rIdH${++ctx.relCounter}"
            ctx.rels.append("<Relationship Id=\"$rid\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/image\" Target=\"media/$name\"/>")
        }
        val id = 1000 + ++ctx.imgCounter
        val fl = o.optString("fl", "")
        val wpNs = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
        val head = if (fl.isEmpty()) {
            "<wp:inline xmlns:wp=\"$wpNs\" distT=\"0\" distB=\"0\" distL=\"0\" distR=\"0\"><wp:extent cx=\"$cx\" cy=\"$cy\"/>"
        } else {
            "<wp:anchor xmlns:wp=\"$wpNs\" distT=\"0\" distB=\"76200\" distL=\"114300\" distR=\"114300\" simplePos=\"0\" relativeHeight=\"251658240\" behindDoc=\"0\" locked=\"0\" layoutInCell=\"1\" allowOverlap=\"1\">" +
                "<wp:simplePos x=\"0\" y=\"0\"/><wp:positionH relativeFrom=\"margin\"><wp:align>$fl</wp:align></wp:positionH>" +
                "<wp:positionV relativeFrom=\"paragraph\"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx=\"$cx\" cy=\"$cy\"/><wp:effectExtent l=\"0\" t=\"0\" r=\"0\" b=\"0\"/>" +
                (if (fl == "center") "<wp:wrapTopAndBottom/>" else "<wp:wrapSquare wrapText=\"bothSides\"/>")
        }
        val tailTag = if (fl.isEmpty()) "</wp:inline>" else "</wp:anchor>"
        return "<w:r><w:drawing>" + head + "<wp:docPr id=\"$id\" name=\"Picture $id\"/>" +
            "<a:graphic xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\"><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\">" +
            "<pic:pic xmlns:pic=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:nvPicPr><pic:cNvPr id=\"$id\" name=\"Picture $id\"/><pic:cNvPicPr/></pic:nvPicPr>" +
            "<pic:blipFill><a:blip xmlns:r=\"${Ns.R}\" r:embed=\"${esc(rid)}\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>" +
            "<pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"$cx\" cy=\"$cy\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></pic:spPr>" +
            "</pic:pic></a:graphicData></a:graphic>" + tailTag + "</w:drawing></w:r>"
    }

    private fun runsXml(runs: JSONArray, ctx: Ctx): String {
        val sb = StringBuilder()
        for (i in 0 until runs.length()) {
            val r = runs.getJSONObject(i)
            when (r.optString("t")) {
                "r" -> sb.append(textRuns(r.optString("x"), r.optJSONObject("f")))
                "br" -> sb.append(if (r.optInt("pb") == 1) "<w:r><w:br w:type=\"page\"/></w:r>" else "<w:r><w:br/></w:r>")
                "img" -> sb.append(imageRun(r, ctx))
                "a" -> {
                    val url = r.optString("url")
                    val inner = runsXml(r.getJSONArray("runs"), ctx)
                    if (url.isEmpty()) sb.append(inner)
                    else {
                        val rid = "rIdH${++ctx.relCounter}"
                        ctx.rels.append("<Relationship Id=\"$rid\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink\" Target=\"${esc(url)}\" TargetMode=\"External\"/>")
                        sb.append("<w:hyperlink xmlns:r=\"${Ns.R}\" r:id=\"$rid\" w:history=\"1\">").append(inner).append("</w:hyperlink>")
                    }
                }
            }
        }
        return sb.toString()
    }

    private fun blocksXml(arr: JSONArray, ctx: Ctx): String {
        val sb = StringBuilder()
        for (i in 0 until arr.length()) {
            val b = arr.getJSONObject(i)
            when (b.optString("t")) {
                "p" -> sb.append("<w:p>").append(pPr(b, ctx)).append(runsXml(b.getJSONArray("runs"), ctx)).append("</w:p>")
                "tbl" -> sb.append(tblXml(b, ctx))
            }
        }
        return sb.toString()
    }

    private fun border(name: String, o: JSONObject?): String {
        if (o == null) return ""
        val st = when (o.optString("st")) { "dashed" -> "dashed"; "dotted" -> "dotted"; "double" -> "double"; else -> "single" }
        return "<w:$name w:val=\"$st\" w:sz=\"${o.optInt("sz", 4)}\" w:space=\"0\" w:color=\"${o.optString("color", "000000")}\"/>"
    }

    private fun tblXml(t: JSONObject, ctx: Ctx): String {
        val rows = t.getJSONArray("rows")
        val gridArr = t.optJSONArray("grid") ?: JSONArray()
        val grid = ArrayList<Int>()
        for (i in 0 until gridArr.length()) grid.add(gridArr.getInt(i).coerceAtLeast(120))
        if (grid.isEmpty()) grid.add(9000)
        val ncols = grid.size
        val sb = StringBuilder("<w:tbl>")
        val tpr = t.optString("tpr", "")
        var tblPr = ""
        if (tpr.isNotEmpty()) {
            try {
                val root = parseXml(tpr.toByteArray(Charsets.UTF_8)).documentElement
                tblPr = elemString(root)
                tblPr = tblPr.replace(Regex("<w:tblW\\b[^>]*/>"), "<w:tblW w:w=\"0\" w:type=\"auto\"/>")
            } catch (_: Exception) {
            }
        }
        if (tblPr.isEmpty()) tblPr = "<w:tblPr><w:tblW w:w=\"0\" w:type=\"auto\"/><w:tblLayout w:type=\"fixed\"/></w:tblPr>"
        sb.append(tblPr)
        sb.append("<w:tblGrid>")
        for (g in grid) sb.append("<w:gridCol w:w=\"$g\"/>")
        sb.append("</w:tblGrid>")
        val vmRemain = IntArray(ncols + 1)
        val vmSpan = IntArray(ncols + 1) { 1 }
        for (ri in 0 until rows.length()) {
            val row = rows.getJSONArray(ri)
            sb.append("<w:tr>")
            var gc = 0
            fun contCell(col: Int) {
                val span = vmSpan[col]
                val w = (col until minOf(col + span, ncols)).sumOf { grid[it] }
                sb.append("<w:tc><w:tcPr><w:tcW w:w=\"$w\" w:type=\"dxa\"/>")
                if (span > 1) sb.append("<w:gridSpan w:val=\"$span\"/>")
                sb.append("<w:vMerge/></w:tcPr><w:p/></w:tc>")
                vmRemain[col]--
            }
            for (ci in 0 until row.length()) {
                while (gc < ncols && vmRemain[gc] > 0) {
                    val span = vmSpan[gc]
                    contCell(gc)
                    gc += span
                }
                val c = row.getJSONObject(ci)
                val gs = c.optInt("gs", 1).coerceAtLeast(1)
                val rs = c.optInt("rs", 1).coerceAtLeast(1)
                val w = if (gc < ncols) (gc until minOf(gc + gs, ncols)).sumOf { grid[it] } else c.optInt("w", 1500)
                sb.append("<w:tc><w:tcPr><w:tcW w:w=\"$w\" w:type=\"dxa\"/>")
                if (gs > 1) sb.append("<w:gridSpan w:val=\"$gs\"/>")
                if (rs > 1) {
                    sb.append("<w:vMerge w:val=\"restart\"/>")
                    if (gc < ncols) { vmRemain[gc] = rs - 1; vmSpan[gc] = gs }
                }
                val bd = c.optJSONObject("bd")
                if (bd != null && bd.length() > 0) {
                    sb.append("<w:tcBorders>").append(border("top", bd.optJSONObject("top"))).append(border("left", bd.optJSONObject("left")))
                        .append(border("bottom", bd.optJSONObject("bottom"))).append(border("right", bd.optJSONObject("right"))).append("</w:tcBorders>")
                }
                val shd = c.optString("shd", "")
                if (shd.isNotEmpty()) sb.append("<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"$shd\"/>")
                val va = c.optString("va", "")
                if (va.isNotEmpty()) sb.append("<w:vAlign w:val=\"$va\"/>")
                sb.append("</w:tcPr>")
                val inner = blocksXml(c.getJSONArray("blocks"), ctx)
                sb.append(inner)
                if (inner.isEmpty() || inner.endsWith("</w:tbl>")) sb.append("<w:p/>")
                sb.append("</w:tc>")
                gc += gs
            }
            while (gc < ncols && vmRemain[gc] > 0) {
                val span = vmSpan[gc]
                contCell(gc)
                gc += span
            }
            sb.append("</w:tr>")
        }
        sb.append("</w:tbl>")
        return sb.toString()
    }

    private fun levelsXml(bullet: Boolean): String {
        val sb = StringBuilder()
        for (i in 0..8) {
            sb.append("<w:lvl w:ilvl=\"$i\"><w:start w:val=\"1\"/>")
            if (bullet) sb.append("<w:numFmt w:val=\"bullet\"/><w:lvlText w:val=\"•\"/>")
            else sb.append("<w:numFmt w:val=\"decimal\"/><w:lvlText w:val=\"%${i + 1}.\"/>")
            sb.append("<w:lvlJc w:val=\"left\"/><w:pPr><w:ind w:left=\"${720 * (i + 1)}\" w:hanging=\"360\"/></w:pPr></w:lvl>")
        }
        return sb.toString()
    }

    fun apply(orig: ByteArray, json: String): ByteArray {
        val pkg = readPackage(orig)
        val docBytes = pkg["word/document.xml"] ?: throw IllegalStateException("DOCX fayli buzilgan.")
        var xml = docBytes.toString(Charsets.UTF_8)
        val bodyOpen = Regex("<w:body\\b[^>]*>").find(xml)
            ?: throw IllegalStateException("Bu fayl tuzilishini saqlab bo'lmadi.")
        val bodyCloseIdx = xml.lastIndexOf("</w:body>")
        if (bodyCloseIdx < 0) throw IllegalStateException("Bu fayl tuzilishini saqlab bo'lmadi.")

        // tanadagi oxirgi (sahifa sozlamalari) sectPr
        var sect = ""
        val sIdx = xml.lastIndexOf("<w:sectPr", bodyCloseIdx)
        val lastBlockEnd = maxOf(xml.lastIndexOf("</w:p>", bodyCloseIdx), xml.lastIndexOf("</w:tbl>", bodyCloseIdx))
        if (sIdx >= 0 && sIdx > lastBlockEnd) sect = xml.substring(sIdx, bodyCloseIdx)

        val stylesXml = pkg["word/styles.xml"]?.toString(Charsets.UTF_8) ?: ""
        val ctx = Ctx(stylesXml)
        val root = JSONObject(json)
        val blocks = root.getJSONArray("blocks")
        var body = blocksXml(blocks, ctx)
        if (body.isEmpty() || body.endsWith("</w:tbl>")) body += "<w:p/>"

        // yangi ro'yxatlar uchun numbering.xml
        if (ctx.needBullet || ctx.needNum) {
            val numPart = pkg["word/numbering.xml"]?.toString(Charsets.UTF_8)
                ?: "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><w:numbering xmlns:w=\"${Ns.W}\"></w:numbering>"
            var n = numPart
            val maxAbs = Regex("w:abstractNumId=\"(\\d+)\"").findAll(n).maxOfOrNull { it.groupValues[1].toInt() } ?: -1
            val maxNum = Regex("<w:num\\b[^>]*w:numId=\"(\\d+)\"").findAll(n).maxOfOrNull { it.groupValues[1].toInt() } ?: 0
            var absId = maxAbs + 1
            var numId = maxNum + 1
            val absXml = StringBuilder()
            val numXml = StringBuilder()
            if (ctx.needBullet) {
                absXml.append("<w:abstractNum w:abstractNumId=\"$absId\"><w:multiLevelType w:val=\"hybridMultilevel\"/>").append(levelsXml(true)).append("</w:abstractNum>")
                numXml.append("<w:num w:numId=\"$numId\"><w:abstractNumId w:val=\"$absId\"/></w:num>")
                ctx.bulletId = numId; absId++; numId++
            }
            if (ctx.needNum) {
                absXml.append("<w:abstractNum w:abstractNumId=\"$absId\"><w:multiLevelType w:val=\"hybridMultilevel\"/>").append(levelsXml(false)).append("</w:abstractNum>")
                numXml.append("<w:num w:numId=\"$numId\"><w:abstractNumId w:val=\"$absId\"/></w:num>")
                ctx.numberId = numId
            }
            val firstNum = n.indexOf("<w:num ")
            n = if (firstNum >= 0) n.substring(0, firstNum) + absXml + n.substring(firstNum) else n.replace("</w:numbering>", "$absXml</w:numbering>")
            n = n.replace("</w:numbering>", "$numXml</w:numbering>")
            pkg["word/numbering.xml"] = n.toByteArray(Charsets.UTF_8)
            if (orig.isNotEmpty() && readPackage(orig)["word/numbering.xml"] == null) {
                ctx.rels.append("<Relationship Id=\"rIdHnum\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering\" Target=\"numbering.xml\"/>")
                val ct = pkg["[Content_Types].xml"]!!.toString(Charsets.UTF_8)
                pkg["[Content_Types].xml"] = ct.replace(
                    "</Types>",
                    "<Override PartName=\"/word/numbering.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml\"/></Types>"
                ).toByteArray(Charsets.UTF_8)
            }
            body = body.replace(Regex("@@BULLET@@(\\d)")) { "<w:numPr><w:ilvl w:val=\"${it.groupValues[1]}\"/><w:numId w:val=\"${ctx.bulletId}\"/></w:numPr>" }
                .replace(Regex("@@NUM@@(\\d)")) { "<w:numPr><w:ilvl w:val=\"${it.groupValues[1]}\"/><w:numId w:val=\"${ctx.numberId}\"/></w:numPr>" }
        }

        xml = xml.substring(0, bodyOpen.range.last + 1) + body + sect + "</w:body>" + xml.substring(bodyCloseIdx + "</w:body>".length)
        pkg["word/document.xml"] = xml.toByteArray(Charsets.UTF_8)

        // aloqalar (rasm, havola, numbering)
        if (ctx.rels.isNotEmpty()) {
            val relsPath = "word/_rels/document.xml.rels"
            val relsXml = pkg[relsPath]?.toString(Charsets.UTF_8)
                ?: "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"></Relationships>"
            pkg[relsPath] = relsXml.replace("</Relationships>", "${ctx.rels}</Relationships>").toByteArray(Charsets.UTF_8)
        }
        for ((path, bytes) in ctx.media) pkg[path] = bytes

        // kontent turlari
        var ct = pkg["[Content_Types].xml"]?.toString(Charsets.UTF_8) ?: ""
        ct = ct.replace(
            "application/vnd.openxmlformats-officedocument.wordprocessingml.template.main+xml",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"
        )
        for (ext in ctx.exts) {
            if (!ct.contains("Extension=\"$ext\"", ignoreCase = true)) {
                val mime = if (ext == "jpeg" || ext == "jpg") "image/jpeg" else "image/$ext"
                ct = ct.replace("</Types>", "<Default Extension=\"$ext\" ContentType=\"$mime\"/></Types>")
            }
        }
        pkg["[Content_Types].xml"] = ct.toByteArray(Charsets.UTF_8)
        return writePackage(pkg)
    }
}
