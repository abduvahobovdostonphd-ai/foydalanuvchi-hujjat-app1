package uz.hujjat.app

import org.json.JSONArray
import org.json.JSONObject
import org.w3c.dom.Element
import java.util.Locale

/** Word faylini formatlari bilan HTML ga o'giradi (ko'rish va tahrirlash uchun). */
class DocxHtml(private val pkg: Map<String, ByteArray>) {

    private class RP {
        var b: Boolean? = null
        var i: Boolean? = null
        var u: Boolean? = null
        var strike: Boolean? = null
        var caps: Boolean? = null
        var color: String? = null
        var hl: String? = null
        var sz: Int? = null
        var font: String? = null
        var va: String? = null
        fun copy(): RP = RP().also {
            it.b = b; it.i = i; it.u = u; it.strike = strike; it.caps = caps
            it.color = color; it.hl = hl; it.sz = sz; it.font = font; it.va = va
        }
    }

    private class PP {
        var jc: String? = null
        var left: Int? = null
        var right: Int? = null
        var first: Int? = null
        var hanging: Int? = null
        var before: Int? = null
        var after: Int? = null
        var line: Int? = null
        var lineRule: String? = null
        var shd: String? = null
        var numId: String? = null
        var ilvl: Int? = null
        var keepNext = false
        var bdr: HashMap<String, String>? = null
        fun copy(): PP = PP().also {
            it.jc = jc; it.left = left; it.right = right; it.first = first; it.hanging = hanging
            it.before = before; it.after = after; it.line = line; it.lineRule = lineRule
            it.shd = shd; it.numId = numId; it.ilvl = ilvl; it.keepNext = keepNext
            it.bdr = bdr?.let { m -> HashMap(m) }
        }
    }

    private class Style(val id: String, val type: String, val basedOn: String?, val pPr: Element?, val rPr: Element?, val tblPr: Element?)
    private class Lvl(val fmt: String, val text: String, val start: Int, val left: Int, val hang: Int, val pPr: Element?)

    private val styles = HashMap<String, Style>()
    private val numAbstract = HashMap<String, Map<Int, Lvl>>()
    private val numToAbs = HashMap<String, String>()
    private val rels: Map<String, Pair<String, String>> = readRels(pkg["word/_rels/document.xml.rels"])
    private var defP = PP()
    private var defR = RP()
    private val themeColors = HashMap<String, String>()
    private var minorFont = "Calibri"
    private var majorFont = "Calibri Light"
    private var pageW = 794
    private var pageH = 1123
    private var mL = 96
    private var mR = 96
    private var mT = 96
    private var mB = 96
    private val imageCache = HashMap<String, String?>()

    var pageWidthPx = 794
        private set

    private fun el(path: String): Element? = pkg[path]?.let { parseXml(it).documentElement }

    private fun wAttr(e: Element?, name: String): String? {
        if (e == null) return null
        val v = e.getAttributeNS(Ns.W, name)
        return if (v.isNotEmpty()) v else e.attrAny(name)
    }

    private fun on(e: Element?): Boolean {
        if (e == null) return false
        val v = wAttr(e, "val")
        return v == null || !(v == "0" || v == "false" || v == "off" || v == "none")
    }

    private fun loadTheme() {
        val t = pkg["word/theme/theme1.xml"]?.toString(Charsets.UTF_8) ?: return
        fun clr(tag: String): String? {
            val m = Regex("<a:$tag>(.*?)</a:$tag>", RegexOption.DOT_MATCHES_ALL).find(t) ?: return null
            val s = m.groupValues[1]
            Regex("srgbClr val=\"([0-9A-Fa-f]{6})\"").find(s)?.let { return it.groupValues[1] }
            Regex("lastClr=\"([0-9A-Fa-f]{6})\"").find(s)?.let { return it.groupValues[1] }
            return null
        }
        for (k in listOf("dk1", "lt1", "dk2", "lt2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink")) {
            clr(k)?.let { themeColors[k] = it }
        }
        Regex("<a:minorFont>\\s*<a:latin typeface=\"([^\"]*)\"").find(t)?.let { minorFont = it.groupValues[1] }
        Regex("<a:majorFont>\\s*<a:latin typeface=\"([^\"]*)\"").find(t)?.let { majorFont = it.groupValues[1] }
    }

    private fun themeColor(name: String): String? = when (name) {
        "text1", "dark1" -> themeColors["dk1"]
        "background1", "light1" -> themeColors["lt1"]
        "text2", "dark2" -> themeColors["dk2"]
        "background2", "light2" -> themeColors["lt2"]
        "hyperlink" -> themeColors["hlink"]
        "followedHyperlink" -> themeColors["folHlink"]
        else -> themeColors[name]
    }

    private fun loadStyles() {
        val root = el("word/styles.xml") ?: return
        root.kid("docDefaults")?.let { d ->
            d.kid("rPrDefault")?.kid("rPr")?.let { applyR(defR, it) }
            d.kid("pPrDefault")?.kid("pPr")?.let { applyP(defP, it) }
        }
        for (s in root.kids("style")) {
            val id = wAttr(s, "styleId") ?: continue
            styles[id] = Style(id, wAttr(s, "type") ?: "paragraph", wAttr(wKid(s, "basedOn"), "val"), wKid(s, "pPr"), wKid(s, "rPr"), wKid(s, "tblPr"))
        }
    }

    private fun wKid(e: Element?, name: String): Element? = e?.kid(name)

    private fun loadNumbering() {
        val root = el("word/numbering.xml") ?: return
        for (a in root.kids("abstractNum")) {
            val id = wAttr(a, "abstractNumId") ?: continue
            val levels = HashMap<Int, Lvl>()
            for (l in a.kids("lvl")) {
                val il = wAttr(l, "ilvl")?.toIntOrNull() ?: continue
                val pPr = l.kid("pPr")
                val ind = pPr?.kid("ind")
                val left = wAttr(ind, "left")?.toIntOrNull() ?: wAttr(ind, "start")?.toIntOrNull() ?: (720 * (il + 1))
                val hang = wAttr(ind, "hanging")?.toIntOrNull() ?: 360
                levels[il] = Lvl(
                    wAttr(l.kid("numFmt"), "val") ?: "decimal",
                    wAttr(l.kid("lvlText"), "val") ?: "",
                    wAttr(l.kid("start"), "val")?.toIntOrNull() ?: 1,
                    left, hang, pPr
                )
            }
            numAbstract[id] = levels
        }
        for (n in root.kids("num")) {
            val id = wAttr(n, "numId") ?: continue
            numToAbs[id] = wAttr(n.kid("abstractNumId"), "val") ?: continue
        }
    }

    private fun numJson(): String {
        val o = JSONObject()
        for ((numId, absId) in numToAbs) {
            val levels = numAbstract[absId] ?: continue
            val arr = JSONArray()
            for (i in 0..8) {
                val l = levels[i]
                val j = JSONObject()
                if (l != null) {
                    j.put("f", l.fmt); j.put("t", l.text); j.put("s", l.start)
                    j.put("l", l.left / 15.0); j.put("h", l.hang / 15.0)
                } else {
                    j.put("f", "decimal"); j.put("t", "%${i + 1}."); j.put("s", 1)
                    j.put("l", 48.0 * (i + 1)); j.put("h", 24.0)
                }
                arr.put(j)
            }
            o.put(numId, arr)
        }
        return o.toString()
    }

    private fun colorOf(e: Element?): String? {
        if (e == null) return null
        val v = wAttr(e, "val")
        val tc = wAttr(e, "themeColor")
        if (tc != null) return themeColor(tc)?.let { "#$it" }
        if (v == null || v == "auto") return null
        return "#$v"
    }

    private fun applyR(r: RP, p: Element) {
        for (e in p.elements()) {
            when (e.localName) {
                "b" -> r.b = on(e)
                "i" -> r.i = on(e)
                "u" -> r.u = wAttr(e, "val").let { it != "none" }
                "strike", "dstrike" -> r.strike = on(e)
                "caps", "smallCaps" -> r.caps = on(e)
                "color" -> colorOf(e)?.let { r.color = it }
                "highlight" -> wAttr(e, "val")?.let { r.hl = highlightColor(it) }
                "shd" -> {
                    val f = wAttr(e, "fill")
                    if (f != null && f != "auto") r.hl = "#$f"
                }
                "sz" -> wAttr(e, "val")?.toIntOrNull()?.let { r.sz = it }
                "rFonts" -> {
                    val f = wAttr(e, "ascii") ?: wAttr(e, "hAnsi")
                    val th = wAttr(e, "asciiTheme") ?: wAttr(e, "hAnsiTheme")
                    if (f != null) r.font = f
                    else if (th != null) r.font = if (th.startsWith("major")) majorFont else minorFont
                }
                "vertAlign" -> r.va = wAttr(e, "val")
            }
        }
    }

    private fun highlightColor(n: String): String? = when (n) {
        "yellow" -> "#FFFF00"; "green" -> "#00FF00"; "cyan" -> "#00FFFF"; "magenta" -> "#FF00FF"
        "blue" -> "#0000FF"; "red" -> "#FF0000"; "darkBlue" -> "#000080"; "darkCyan" -> "#008080"
        "darkGreen" -> "#008000"; "darkMagenta" -> "#800080"; "darkRed" -> "#800000"; "darkYellow" -> "#808000"
        "darkGray" -> "#808080"; "lightGray" -> "#C0C0C0"; "black" -> "#000000"; "white" -> "#FFFFFF"
        else -> null
    }

    private fun applyP(p: PP, e: Element) {
        for (k in e.elements()) {
            when (k.localName) {
                "jc" -> p.jc = wAttr(k, "val")
                "ind" -> {
                    wAttr(k, "left")?.toIntOrNull()?.let { p.left = it }
                    wAttr(k, "start")?.toIntOrNull()?.let { p.left = it }
                    wAttr(k, "right")?.toIntOrNull()?.let { p.right = it }
                    wAttr(k, "end")?.toIntOrNull()?.let { p.right = it }
                    wAttr(k, "firstLine")?.toIntOrNull()?.let { p.first = it; p.hanging = null }
                    wAttr(k, "hanging")?.toIntOrNull()?.let { p.hanging = it; p.first = null }
                }
                "spacing" -> {
                    wAttr(k, "before")?.toIntOrNull()?.let { p.before = it }
                    wAttr(k, "after")?.toIntOrNull()?.let { p.after = it }
                    wAttr(k, "line")?.toIntOrNull()?.let { p.line = it }
                    wAttr(k, "lineRule")?.let { p.lineRule = it }
                }
                "shd" -> wAttr(k, "fill")?.let { if (it != "auto") p.shd = "#$it" }
                "numPr" -> {
                    wAttr(k.kid("numId"), "val")?.let { p.numId = it }
                    wAttr(k.kid("ilvl"), "val")?.toIntOrNull()?.let { p.ilvl = it }
                }
                "keepNext" -> p.keepNext = on(k)
                "pBdr" -> {
                    val m = p.bdr ?: HashMap<String, String>().also { p.bdr = it }
                    for (b in k.elements()) {
                        val side = b.localName
                        if (side != "top" && side != "bottom" && side != "left" && side != "right" && side != "start" && side != "end") continue
                        val key = when (side) { "start" -> "left"; "end" -> "right"; else -> side }
                        val v = wAttr(b, "val") ?: continue
                        if (v == "nil" || v == "none") { m[key] = "none"; continue }
                        val sz = wAttr(b, "sz")?.toIntOrNull() ?: 4
                        var px = sz / 8.0 * 4.0 / 3.0
                        if (px < 1.0) px = 1.0
                        val style = when (v) { "double" -> "double"; "dotted" -> "dotted"; "dashed", "dashSmallGap", "dashDotStroked" -> "dashed"; else -> "solid" }
                        if (style == "double" && px < 3.0) px = 3.0
                        val col = wAttr(b, "color")?.let { if (it == "auto") "#000000" else "#$it" } ?: "#000000"
                        val sp = wAttr(b, "space")?.toIntOrNull() ?: 0
                        m[key] = "${fmtNum(px)}px $style $col|$sp"
                    }
                }
            }
        }
    }

    private fun chain(id: String?): List<Style> {
        val out = ArrayList<Style>()
        var cur = id
        var guard = 0
        while (cur != null && guard++ < 20) {
            val s = styles[cur] ?: break
            out.add(0, s)
            cur = s.basedOn
        }
        return out
    }

    private fun fontCss(name: String): String {
        val n = name.replace("'", "")
        val generic = when {
            n.contains("Times", true) || n.contains("Cambria", true) || n.contains("Georgia", true) ||
                n.contains("Garamond", true) || n.contains("Book", true) || n.contains("Palatino", true) -> "serif"
            n.contains("Courier", true) || n.contains("Consolas", true) || n.contains("Mono", true) -> "monospace"
            else -> "sans-serif"
        }
        val alias = when {
            n.equals("Calibri", true) -> ", Carlito"
            n.equals("Cambria", true) -> ", Caladea"
            n.equals("Arial", true) -> ", Liberation Sans, Roboto"
            n.equals("Times New Roman", true) -> ", Liberation Serif, Noto Serif"
            else -> ""
        }
        return "'$n'$alias, $generic"
    }

    private fun runCss(r: RP): String {
        val sb = StringBuilder()
        r.font?.let { sb.append("font-family:").append(fontCss(it)).append(';') }
        var sz = (r.sz ?: 22) / 2.0
        if (r.va == "superscript" || r.va == "subscript") sz *= 0.65
        sb.append("font-size:").append(fmtNum(sz)).append("pt;")
        if (r.b == true) sb.append("font-weight:bold;")
        if (r.i == true) sb.append("font-style:italic;")
        val deco = ArrayList<String>()
        if (r.u == true) deco.add("underline")
        if (r.strike == true) deco.add("line-through")
        if (deco.isNotEmpty()) sb.append("text-decoration:").append(deco.joinToString(" ")).append(';')
        r.color?.let { sb.append("color:").append(it).append(';') }
        r.hl?.let { sb.append("background-color:").append(it).append(';') }
        if (r.caps == true) sb.append("text-transform:uppercase;")
        if (r.va == "superscript") sb.append("vertical-align:super;")
        if (r.va == "subscript") sb.append("vertical-align:sub;")
        return sb.toString()
    }

    private fun fmtNum(d: Double): String = String.format(Locale.US, "%.2f", d).trimEnd('0').trimEnd('.')

    private fun effectiveP(pPr: Element?, styleId: String?): PP {
        val pp = defP.copy()
        val ch = chain(styleId ?: "Normal")
        for (s in ch) s.pPr?.let { applyP(pp, it) }
        if (pPr != null) {
            val tmp = PP()
            applyP(tmp, pPr)
            // raqamlash ichidagi chekinish
            val nid = tmp.numId ?: pp.numId
            val il = tmp.ilvl ?: pp.ilvl ?: 0
            if (nid != null && nid != "0") {
                val lvl = numAbstract[numToAbs[nid]]?.get(il)
                if (lvl != null) {
                    pp.left = lvl.left; pp.hanging = lvl.hang; pp.first = null
                    lvl.pPr?.let { applyP(pp, it) }
                }
            }
            applyP(pp, pPr)
        } else {
            val nid = pp.numId
            val il = pp.ilvl ?: 0
            if (nid != null && nid != "0") {
                numAbstract[numToAbs[nid]]?.get(il)?.let { pp.left = it.left; pp.hanging = it.hang; pp.first = null }
            }
        }
        return pp
    }

    private fun baseR(styleId: String?): RP {
        val r = defR.copy()
        if (r.font == null) r.font = minorFont
        for (s in chain(styleId ?: "Normal")) s.rPr?.let { applyR(r, it) }
        return r
    }

    private fun mediaFor(rid: String?, baseDir: String = "word"): String? {
        if (rid == null) return null
        val tgt = rels[rid]?.first ?: return null
        val path = resolvePath(baseDir, tgt)
        return imageCache.getOrPut(path) {
            val bytes = pkg[path] ?: return@getOrPut null
            val mime = mimeOfImage(path) ?: return@getOrPut null
            dataUri(mime, bytes)
        }
    }

    private fun paraHtml(p: Element, sb: StringBuilder) {
        val pPr = p.kid("pPr")
        val styleId = wAttr(pPr?.kid("pStyle"), "val")
        val pp = effectiveP(pPr, styleId)
        val base = baseR(styleId)
        pPr?.kid("rPr")?.let { applyR(base, it) }

        val css = StringBuilder()
        when (pp.jc) {
            "center" -> css.append("text-align:center;")
            "right", "end" -> css.append("text-align:right;")
            "both", "distribute" -> css.append("text-align:justify;")
        }
        val numbered = pp.numId != null && pp.numId != "0"
        val bd = pp.bdr?.filterValues { it != "none" }
        val hasLR = bd != null && (bd.containsKey("left") || bd.containsKey("right"))
        val indName = if (hasLR) "margin" else "padding"
        pp.left?.let { css.append(indName).append("-left:").append(fmtNum(it / 15.0)).append("px;") }
        pp.right?.let { css.append(indName).append("-right:").append(fmtNum(it / 15.0)).append("px;") }
        if (pp.hanging != null) css.append("text-indent:-").append(fmtNum(pp.hanging!! / 15.0)).append("px;")
        else if (pp.first != null) css.append("text-indent:").append(fmtNum(pp.first!! / 15.0)).append("px;")
        css.append("margin-top:").append(fmtNum((pp.before ?: 0) / 20.0)).append("pt;margin-bottom:").append(fmtNum((pp.after ?: 0) / 20.0)).append("pt;")
        if (!hasLR) css.append("margin-left:0;margin-right:0;")
        bd?.forEach { (side, v) ->
            val parts = v.split('|')
            css.append("border-").append(side).append(':').append(parts[0]).append(";padding-").append(side).append(':').append(parts.getOrElse(1) { "0" }).append("pt;")
        }
        val line = pp.line
        if (line != null) {
            if (pp.lineRule == "exact" || pp.lineRule == "atLeast") css.append("line-height:").append(fmtNum(line / 20.0)).append("pt;")
            else css.append("line-height:").append(fmtNum(line / 240.0)).append(";")
        }
        pp.shd?.let { css.append("background-color:").append(it).append(';') }
        css.append(runCss(base))

        sb.append("<p")
        if (styleId != null) sb.append(" data-ps=\"").append(escHtml(styleId)).append('"')
        if (pPr != null) sb.append(" data-ppr=\"").append(escHtml(xmlString(pPr))).append('"')
        if (numbered) sb.append(" data-numid=\"").append(pp.numId).append("\" data-ilvl=\"").append(pp.ilvl ?: 0).append('"')
        sb.append(" style=\"").append(css).append("\">")
        val start = sb.length
        inline(p, base, sb)
        if (sb.length == start) sb.append("<br>")
        sb.append("</p>")
    }

    private fun xmlString(e: Element): String {
        // pPr ichidagi sectPr/rPr/numPr saqlanadi; faqat matn ko'rinishi
        val t = javax.xml.transform.TransformerFactory.newInstance().newTransformer()
        t.setOutputProperty(javax.xml.transform.OutputKeys.OMIT_XML_DECLARATION, "yes")
        val w = java.io.StringWriter()
        t.transform(javax.xml.transform.dom.DOMSource(e), javax.xml.transform.stream.StreamResult(w))
        return w.toString()
    }

    private fun inline(parent: Element, base: RP, sb: StringBuilder) {
        for (e in parent.elements()) {
            when (e.localName) {
                "r" -> runHtml(e, base, sb)
                "hyperlink" -> {
                    val rid = e.getAttributeNS(Ns.R, "id").ifEmpty { e.attrAny("id") ?: "" }
                    val url = rels[rid]?.first
                    if (url != null) {
                        sb.append("<a data-href=\"").append(escHtml(url)).append("\" style=\"color:#0563C1;\">")
                        inline(e, base, sb)
                        sb.append("</a>")
                    } else inline(e, base, sb)
                }
                "ins", "smartTag", "customXml", "fldSimple", "sdt", "sdtContent" -> inline(e, base, sb)
            }
        }
    }

    private fun runHtml(r: Element, base: RP, sb: StringBuilder) {
        val rp = base.copy()
        val rPr = r.kid("rPr")
        if (rPr != null) {
            wAttr(rPr.kid("rStyle"), "val")?.let { sid -> chain(sid).forEach { s -> s.rPr?.let { applyR(rp, it) } } }
            applyR(rp, rPr)
        }
        val css = runCss(rp)
        val text = StringBuilder()
        fun flush() {
            if (text.isNotEmpty()) {
                sb.append("<span style=\"").append(css).append("\">").append(escHtml(text.toString())).append("</span>")
                text.setLength(0)
            }
        }
        for (c in r.elements()) {
            when (c.localName) {
                "t" -> text.append(c.textContent)
                "tab" -> text.append('\t')
                "noBreakHyphen" -> text.append('‑')
                "sym" -> wAttr(c, "char")?.toIntOrNull(16)?.let { text.append(if (it >= 0xF000) '•' else it.toChar()) }
                "br", "cr" -> {
                    flush()
                    if (wAttr(c, "type") == "page") sb.append("<br data-pb=\"1\">") else sb.append("<br>")
                }
                "drawing" -> { flush(); drawing(c, sb) }
                "pict", "object" -> { flush(); pict(c, sb) }
                "AlternateContent" -> {
                    flush()
                    val choice = c.kid("Choice") ?: c.kid("Fallback")
                    choice?.let { for (x in it.elements()) if (x.localName == "drawing") drawing(x, sb) else if (x.localName == "pict") pict(x, sb) }
                }
            }
        }
        flush()
    }

    private fun drawing(d: Element, sb: StringBuilder) {
        val blip = d.descendants("blip").firstOrNull() ?: return
        val rid = blip.getAttributeNS(Ns.R, "embed").ifEmpty { blip.attrAny("embed") ?: "" }
        val src = mediaFor(rid) ?: run {
            sb.append("<span style=\"color:#888\">[rasm]</span>")
            return
        }
        val ext = d.descendants("extent").firstOrNull()
        val cx = ext?.getAttribute("cx")?.toLongOrNull() ?: 0L
        val cy = ext?.getAttribute("cy")?.toLongOrNull() ?: 0L
        val w = if (cx > 0) cx / 9525.0 else 0.0
        val h = if (cy > 0) cy / 9525.0 else 0.0
        var fl = ""
        val anchor = d.descendants("anchor").firstOrNull()
        if (anchor != null) {
            val ph = anchor.descendants("positionH").firstOrNull()
            val al = ph?.descendants("align")?.firstOrNull()?.textContent?.trim()
            val off = ph?.descendants("posOffset")?.firstOrNull()?.textContent?.trim()?.toLongOrNull()
            fl = when {
                al == "right" -> "right"
                al == "center" -> "center"
                al == "left" -> "left"
                off != null && off / 9525.0 > (pageW - mL - mR) / 2.0 -> "right"
                else -> "left"
            }
        }
        sb.append("<img data-rid=\"").append(escHtml(rid)).append("\" src=\"").append(src).append('"')
        if (w > 0) sb.append(" width=\"").append(w.toInt()).append("\" height=\"").append(h.toInt()).append('"')
        if (fl.isNotEmpty()) sb.append(" data-float=\"").append(fl).append('"')
        val fcss = when (fl) {
            "left" -> "float:left;margin:0 12px 6px 0;"
            "right" -> "float:right;margin:0 0 6px 12px;"
            "center" -> "display:block;margin:6px auto;"
            else -> ""
        }
        sb.append(" style=\"max-width:100%;").append(fcss).append("\">")
    }

    private fun pict(p: Element, sb: StringBuilder) {
        val im = p.descendants("imagedata").firstOrNull() ?: return
        val rid = im.attrAny("id") ?: return
        val src = mediaFor(rid) ?: return
        sb.append("<img data-rid=\"").append(escHtml(rid)).append("\" src=\"").append(src).append("\" style=\"max-width:100%;\">")
    }

    // ------------------------------------------------------------------ jadvallar

    private fun borderCss(b: Element?): String? {
        if (b == null) return null
        val v = wAttr(b, "val") ?: return null
        if (v == "nil" || v == "none") return "none"
        val sz = (wAttr(b, "sz")?.toIntOrNull() ?: 4) / 8.0 * 1.333
        val c = wAttr(b, "color").let { if (it == null || it == "auto") "#000000" else "#$it" }
        return "${fmtNum(maxOf(1.0, sz))}px ${if (v == "dashed" || v == "dotted") v else "solid"} $c"
    }

    private fun tableBorders(tblPr: Element?, styleId: String?): Map<String, String> {
        val out = HashMap<String, String>()
        fun take(tb: Element?) {
            if (tb == null) return
            for (k in tb.elements()) {
                borderCss(k)?.let { out[k.localName] = it }
            }
        }
        for (s in chain(styleId)) take(s.tblPr?.kid("tblBorders"))
        take(tblPr?.kid("tblBorders"))
        return out
    }

    private class Cell(val col: Int, val span: Int, val vm: Int, val e: Element)

    private fun tableHtml(t: Element, sb: StringBuilder) {
        val tblPr = t.kid("tblPr")
        val styleId = wAttr(tblPr?.kid("tblStyle"), "val")
        val borders = tableBorders(tblPr, styleId)
        val grid = t.kid("tblGrid")?.kids("gridCol")?.map { (wAttr(it, "w")?.toIntOrNull() ?: 0) / 15.0 } ?: emptyList()
        val rows = t.kids("tr")
        val matrix = ArrayList<List<Cell>>()
        for (tr in rows) {
            var col = 0
            val cells = ArrayList<Cell>()
            for (tc in tr.kids("tc")) {
                val pr = tc.kid("tcPr")
                val span = wAttr(pr?.kid("gridSpan"), "val")?.toIntOrNull() ?: 1
                val vmEl = pr?.kid("vMerge")
                val vm = if (vmEl == null) 0 else if (wAttr(vmEl, "val") == "restart") 1 else 2
                cells.add(Cell(col, span, vm, tc))
                col += span
            }
            matrix.add(cells)
        }
        sb.append("<table data-tpr=\"").append(escHtml(tblPr?.let { xmlString(it) } ?: "")).append("\" style=\"border-collapse:collapse;table-layout:fixed;")
        if (grid.isNotEmpty()) sb.append("width:").append(fmtNum(grid.sum())).append("px;")
        sb.append("\"><colgroup>")
        for (g in grid) sb.append("<col style=\"width:").append(fmtNum(g)).append("px\">")
        sb.append("</colgroup><tbody>")
        for ((ri, cells) in matrix.withIndex()) {
            val tr = rows[ri]
            val h = wAttr(tr.kid("trPr")?.kid("trHeight"), "val")?.toIntOrNull()
            sb.append("<tr")
            if (h != null) sb.append(" style=\"height:").append(fmtNum(h / 15.0)).append("px\"")
            sb.append(">")
            for (c in cells) {
                if (c.vm == 2) continue
                var rs = 1
                if (c.vm == 1) {
                    var r2 = ri + 1
                    while (r2 < matrix.size && matrix[r2].any { it.col == c.col && it.vm == 2 }) { rs++; r2++ }
                }
                val pr = c.e.kid("tcPr")
                val tcb = pr?.kid("tcBorders")
                val first = ri == 0
                val last = ri == matrix.size - 1
                val lcol = c.col == 0
                val rcol = c.col + c.span >= grid.size
                fun side(name: String, edge: Boolean, outer: String, inner: String): String? {
                    borderCss(tcb?.kid(name))?.let { return it }
                    return if (edge) borders[outer] else borders[inner]
                }
                val css = StringBuilder("vertical-align:top;overflow:hidden;")
                side("top", first, "top", "insideH")?.let { css.append("border-top:").append(it).append(';') }
                side("bottom", last, "bottom", "insideH")?.let { css.append("border-bottom:").append(it).append(';') }
                side("left", lcol, "left", "insideV")?.let { css.append("border-left:").append(it).append(';') }
                side("right", rcol, "right", "insideV")?.let { css.append("border-right:").append(it).append(';') }
                css.append("padding:2px 7px;")
                wAttr(pr?.kid("shd"), "fill")?.let { if (it != "auto") css.append("background-color:#").append(it).append(';') }
                when (wAttr(pr?.kid("vAlign"), "val")) {
                    "center" -> css.append("vertical-align:middle;")
                    "bottom" -> css.append("vertical-align:bottom;")
                }
                sb.append("<td")
                if (c.span > 1) sb.append(" colspan=\"").append(c.span).append('"')
                if (rs > 1) sb.append(" rowspan=\"").append(rs).append('"')
                sb.append(" style=\"").append(css).append("\">")
                val before = sb.length
                blocks(c.e, sb)
                if (sb.length == before) sb.append("<p><br></p>")
                sb.append("</td>")
            }
            sb.append("</tr>")
        }
        sb.append("</tbody></table><p data-filler=\"1\" style=\"margin:0\"><br></p>")
    }

    private fun blocks(parent: Element, sb: StringBuilder) {
        for (e in parent.elements()) {
            when (e.localName) {
                "p" -> paraHtml(e, sb)
                "tbl" -> tableHtml(e, sb)
                "sdt" -> e.kid("sdtContent")?.let { blocks(it, sb) }
                "sdtContent", "customXml" -> blocks(e, sb)
            }
        }
    }

    private fun readSection(body: Element) {
        val sect = body.kids("sectPr").lastOrNull() ?: return
        sect.kid("pgSz")?.let {
            wAttr(it, "w")?.toIntOrNull()?.let { w -> pageW = (w / 15.0).toInt() }
            wAttr(it, "h")?.toIntOrNull()?.let { h -> pageH = (h / 15.0).toInt() }
        }
        sect.kid("pgMar")?.let {
            wAttr(it, "left")?.toIntOrNull()?.let { v -> mL = (v / 15.0).toInt() }
            wAttr(it, "right")?.toIntOrNull()?.let { v -> mR = (v / 15.0).toInt() }
            wAttr(it, "top")?.toIntOrNull()?.let { v -> mT = (v / 15.0).toInt() }
            wAttr(it, "bottom")?.toIntOrNull()?.let { v -> mB = (v / 15.0).toInt() }
        }
    }

    /** Word o'zi hisoblagan sahifalar soni (docProps/app.xml); noma'lum bo'lsa 0. */
    private fun origPages(): Int = try {
        val t = String(pkg["docProps/app.xml"] ?: return 0, Charsets.UTF_8)
        Regex("<Pages>\\s*(\\d+)\\s*</Pages>").find(t)?.groupValues?.get(1)?.toInt() ?: 0
    } catch (e: Exception) { 0 }

    fun render(): String {
        loadTheme()
        loadStyles()
        loadNumbering()
        val docXml = pkg["word/document.xml"] ?: throw IllegalStateException("DOCX fayli buzilgan: document.xml yo'q.")
        val body = parseXml(docXml).documentElement.kid("body")
            ?: throw IllegalStateException("DOCX fayli buzilgan: body yo'q.")
        readSection(body)
        pageWidthPx = pageW
        val bodyHtml = StringBuilder()
        blocks(body, bodyHtml)
        if (bodyHtml.isEmpty()) bodyHtml.append("<p style=\"margin:0;font-size:11pt\"><br></p>")
        val contentW = pageW - mL - mR
        val sbOut = StringBuilder()
        sbOut.append("<!DOCTYPE html><html><head><meta charset=\"utf-8\">")
        sbOut.append("<meta name=\"viewport\" content=\"width=").append(pageW + 24)
            .append(", user-scalable=yes, minimum-scale=0.2, maximum-scale=8\">")
        sbOut.append("<meta name=\"color-scheme\" content=\"light\"><style>")
            .append(Assets.text("word.css")).append("</style></head><body>")
        sbOut.append("<div id=\"doc\" contenteditable=\"false\" spellcheck=\"false\" style=\"width:")
            .append(contentW).append("px;min-height:").append(pageH - mT - mB)
            .append("px;padding:").append(mT).append("px ").append(mR).append("px ").append(mB).append("px ").append(mL).append("px;\">")
        sbOut.append(bodyHtml).append("</div><script>window.PG={h:").append(pageH).append(",mt:").append(mT).append(",mb:").append(mB).append(",pages:").append(origPages()).append("};window.NUM=").append(numJson()).append(";")
            .append(Assets.text("word.js")).append("</script></body></html>")
        return sbOut.toString()
    }
}

object Assets {
    lateinit var ctx: android.content.Context
    private val cache = HashMap<String, String>()
    fun text(name: String): String = cache.getOrPut(name) {
        ctx.assets.open(name).use { it.readBytes().toString(Charsets.UTF_8) }
    }
}
