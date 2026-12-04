package uz.hujjat.app

import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.charset.Charset

/**
 * Eski formatlar (.doc, .rtf) ni ichki ravishda DOCX paketiga aylantiradi.
 * Shundan so'ng ular Word ko'rinishida (DocxHtml) ochiladi va DOCX sifatida saqlanadi.
 */
object Legacy {

    // ------------------------------------------------------------------ umumiy model

    class Fmt(
        var b: Boolean = false, var i: Boolean = false, var u: Boolean = false, var s: Boolean = false,
        var sz: Int = 0, var color: String? = null, var font: String? = null
    ) {
        fun copy() = Fmt(b, i, u, s, sz, color, font)
        fun same(o: Fmt) = b == o.b && i == o.i && u == o.u && s == o.s && sz == o.sz && color == o.color && font == o.font
    }

    class Seg(val f: Fmt, val text: StringBuilder)
    class Par(val segs: List<Seg>, val jc: String)

    sealed interface Blk
    class BPar(val p: Par) : Blk
    class BTbl(val rows: List<List<List<Par>>>) : Blk

    class Page(var w: Int = 11906, var h: Int = 16838, var l: Int = 1440, var r: Int = 1440, var t: Int = 1440, var b: Int = 1440)

    fun sniff(bytes: ByteArray): String {
        if (bytes.size < 4) return ""
        val b0 = bytes[0].toInt() and 0xFF
        val b1 = bytes[1].toInt() and 0xFF
        if (b0 == 'P'.code && b1 == 'K'.code) return "docx"
        if (bytes.size >= 8 && b0 == 0xD0 && b1 == 0xCF) return "doc"
        val head = String(bytes, 0, minOf(bytes.size, 600), Charsets.ISO_8859_1).trimStart('\uFEFF', 'ï', '»', '¿', ' ', '\n', '\r', '\t')
        val low = head.lowercase()
        return when {
            low.startsWith("{\\rtf") -> "rtf"
            low.startsWith("mime-version") || low.startsWith("<!doctype") || low.startsWith("<html") || low.contains("<html") -> "html"
            low.startsWith("<?xml") -> "xml"
            else -> ""
        }
    }

    /** HTML / MHT / WordprocessingML (XML) ni oddiy matn hujjatiga aylantiradi. */
    fun markupToDocx(bytes: ByteArray): ByteArray {
        var t = String(bytes, Charsets.UTF_8)
        if (t.contains('\uFFFD')) t = String(bytes, Charset.forName("windows-1252"))
        val bi = t.indexOf("<body", ignoreCase = true)
        if (bi >= 0) t = t.substring(bi)
        t = t.replace(Regex("(?is)<(script|style|head)[^>]*>.*?</\\1>"), "")
        t = t.replace(Regex("(?i)</(p|div|tr|li|h[1-6]|w:p)>|<br\\s*/?>"), "\n")
        t = t.replace(Regex("(?i)</(td|th|w:tc)>"), "\t")
        t = t.replace(Regex("<[^>]+>"), "")
        t = t.replace("&nbsp;", " ").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&amp;", "&")
        t = t.replace(Regex("&#(\\d+);")) { m -> m.groupValues[1].toIntOrNull()?.toChar()?.toString() ?: "" }
        val blocks = t.split('\n').map { it.trim() }.filter { it.isNotEmpty() }.map { line ->
            BPar(Par(listOf(Seg(Fmt(), StringBuilder(line.replace(Regex("\\s{2,}"), " ")))), "left")) as Blk
        }
        return DocxGen.build(blocks, Page())
    }

    /** Makrosli DOCM/DOTM -> makrosiz DOCX. */
    fun stripMacros(bytes: ByteArray): ByteArray {
        val pkg = readPackage(bytes)
        val m = LinkedHashMap<String, ByteArray>()
        for ((k, v) in pkg) {
            if (k.contains("vbaProject") || k.contains("vbaData") || k.endsWith("vbaProject.bin.rels")) continue
            when {
                k == "[Content_Types].xml" -> {
                    var x = String(v, Charsets.UTF_8)
                    x = x.replace("application/vnd.ms-word.document.macroEnabled.main+xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml")
                    x = x.replace("application/vnd.ms-word.template.macroEnabledTemplate.main+xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml")
                    x = x.replace(Regex("<Override[^>]*vba[^>]*/>"), "").replace(Regex("<Default[^>]*vnd.ms-office.vbaProject[^>]*/>"), "")
                    m[k] = x.toByteArray()
                }
                k == "word/_rels/document.xml.rels" -> {
                    m[k] = String(v, Charsets.UTF_8).replace(Regex("<Relationship [^>]*vbaProject[^>]*/>"), "").toByteArray()
                }
                else -> m[k] = v
            }
        }
        return writePackage(m)
    }

    /** Oxirgi chora: noma'lum tuzilmali .doc dan o'qiladigan matnni terib oladi. */
    fun scrapeDoc(bytes: ByteArray): ByteArray {
        val sb = StringBuilder()
        val cur = StringBuilder()
        fun flush() { if (cur.length >= 20) { sb.append(cur).append('\r') }; cur.setLength(0) }
        var i = 0
        // UTF-16LE
        while (i + 1 < bytes.size) {
            val lo = bytes[i].toInt() and 0xFF
            val hi = bytes[i + 1].toInt() and 0xFF
            val ch = (hi shl 8) or lo
            if ((ch in 0x20..0x7E || ch in 0xA0..0x24F || ch in 0x400..0x4FF || ch == 0x2019 || ch == 0x201C || ch == 0x201D) ) { cur.append(ch.toChar()); i += 2 }
            else if (ch == 0x0D || ch == 0x07) { flush(); i += 2 }
            else { flush(); i++ }
        }
        flush()
        if (sb.isBlank()) {
            val w = String(bytes, Charset.forName("windows-1252"))
            for (ch in w) { if (ch.code in 0x20..0x7E || ch.code >= 0xA0) cur.append(ch) else flush() }
            flush()
        }
        val blocks = sb.toString().split('\r').filter { it.isNotBlank() }.map { BPar(Par(listOf(Seg(Fmt(), StringBuilder(it))), "left")) as Blk }
        if (blocks.isEmpty()) throw IllegalStateException("Fayldan matn topilmadi.")
        return DocxGen.build(blocks, Page())
    }

    // ------------------------------------------------------------------ RTF

    private class RS(
        var b: Boolean = false, var i: Boolean = false, var u: Boolean = false, var s: Boolean = false,
        var fs: Int = 0, var cf: Int = 0, var f: Int = -1, var skip: Boolean = false, var uc: Int = 1,
        var dest: String = ""
    ) {
        fun copy() = RS(b, i, u, s, fs, cf, f, skip, uc, dest)
    }

    private val SKIP = setOf(
        "stylesheet", "info", "pict", "object", "header", "footer", "headerl", "headerr", "headerf",
        "footerl", "footerr", "footerf", "footnote", "fldinst", "themedata", "colorschememapping",
        "latentstyles", "listtable", "listoverridetable", "rsidtbl", "generator", "xmlnstbl", "datastore",
        "private", "revtbl", "pnseclvl", "shpinst", "nonshppict", "bkmkstart", "bkmkend", "operator"
    )

    fun rtfToDocx(bytes: ByteArray): ByteArray {
        val s = String(bytes, Charsets.ISO_8859_1)
        var cp = 1252
        val fonts = HashMap<Int, String>()
        val colors = ArrayList<String>()
        val page = Page()
        val blocks = ArrayList<Blk>()

        var st = RS()
        val stack = ArrayList<RS>()
        var segs = ArrayList<Seg>()
        var jc = "left"
        var inTbl = false
        var cellPars = ArrayList<Par>()
        var cells = ArrayList<List<Par>>()
        var rows = ArrayList<List<List<Par>>>()
        var tmpFont = -1
        val fontName = StringBuilder()
        var cr = 0; var cg = 0; var cb = 0
        var pendingSkip = 0

        fun cs(): Charset = try { Charset.forName("windows-$cp") } catch (e: Exception) { Charsets.ISO_8859_1 }
        fun fmtNow(): Fmt = Fmt(
            st.b, st.i, st.u, st.s, st.fs,
            if (st.cf > 0 && st.cf < colors.size) colors[st.cf] else null,
            if (st.f >= 0) fonts[st.f] else null
        )
        fun emit(t: String) {
            if (t.isEmpty()) return
            val f = fmtNow()
            val last = segs.lastOrNull()
            if (last != null && last.f.same(f)) last.text.append(t) else segs.add(Seg(f, StringBuilder(t)))
        }
        fun flushTable() {
            if (rows.isNotEmpty()) { blocks.add(BTbl(ArrayList(rows))); rows = ArrayList() }
            if (cells.isNotEmpty() || cellPars.isNotEmpty()) { cells = ArrayList(); cellPars = ArrayList() }
        }
        fun endPar() {
            val p = Par(ArrayList(segs), jc)
            segs = ArrayList()
            if (inTbl) cellPars.add(p)
            else { flushTable(); blocks.add(BPar(p)) }
        }
        fun endCell() {
            if (segs.isNotEmpty() || cellPars.isEmpty()) cellPars.add(Par(ArrayList(segs), jc))
            segs = ArrayList()
            cells.add(cellPars); cellPars = ArrayList()
        }
        fun endRow() {
            if (cells.isNotEmpty()) rows.add(cells)
            cells = ArrayList()
        }

        var i = 0
        val n = s.length
        fun hex(c: Char) = Character.digit(c, 16)

        while (i < n) {
            val c = s[i]
            if (pendingSkip > 0 && c != '{' && c != '}') {
                if (c == '\\' && i + 1 < n && s[i + 1] == '\'') { i += 4; pendingSkip--; continue }
                if (c == '\\') { /* boshqa boshqaruv so'zi: skipni bekor qilmaymiz */ } else { i++; pendingSkip--; continue }
            }
            when (c) {
                '{' -> {
                    stack.add(st); st = st.copy(); i++
                    if (i < n && s[i] == '\\') {
                        if (i + 1 < n && s[i + 1] == '*') st.skip = true
                        else {
                            var j = i + 1
                            while (j < n && s[j].isLetter()) j++
                            val w = s.substring(i + 1, j)
                            if (w in SKIP) st.skip = true
                            if (w == "fonttbl") st.dest = "fonttbl"
                            if (w == "colortbl") { st.dest = "colortbl"; if (colors.isEmpty()) colors.add("") }
                        }
                    }
                    if (st.dest == "fonttbl") { tmpFont = -1; fontName.setLength(0) }
                }
                '}' -> {
                    if (st.dest == "fonttbl" && stack.isNotEmpty() && stack.last().dest == "fonttbl" && tmpFont >= 0 && fontName.isNotBlank()) {
                        fonts[tmpFont] = fontName.toString().trim().trimEnd(';'); fontName.setLength(0)
                    }
                    if (stack.isNotEmpty()) st = stack.removeAt(stack.size - 1)
                    i++
                }
                '\\' -> {
                    i++
                    if (i >= n) break
                    val d = s[i]
                    if (!d.isLetter()) {
                        i++
                        when (d) {
                            '\'' -> {
                                if (i + 1 < n) {
                                    val v = hex(s[i]) * 16 + hex(s[i + 1]); i += 2
                                    if (!st.skip && st.dest.isEmpty() && v >= 0) emit(String(byteArrayOf(v.toByte()), cs()))
                                    else if (st.dest == "fonttbl" && v >= 0) fontName.append(String(byteArrayOf(v.toByte()), cs()))
                                }
                            }
                            '\\', '{', '}' -> if (!st.skip && st.dest.isEmpty()) emit(d.toString())
                            '~' -> if (!st.skip && st.dest.isEmpty()) emit(" ")
                            '_' -> if (!st.skip && st.dest.isEmpty()) emit("-")
                            '\n', '\r' -> if (!st.skip && st.dest.isEmpty()) endPar()
                            else -> {}
                        }
                    } else {
                        var j = i
                        while (j < n && s[j].isLetter()) j++
                        val w = s.substring(i, j)
                        var k = j
                        var neg = false
                        if (k < n && s[k] == '-') { neg = true; k++ }
                        val ds = k
                        while (k < n && s[k].isDigit()) k++
                        var num: Int? = if (k > ds) s.substring(ds, k).toIntOrNull() else null
                        if (num != null && neg) num = -num
                        if (k == ds) k = j // minus without digits
                        if (k < n && s[k] == ' ') k++
                        i = k
                        val on = num == null || num != 0
                        // sahifa va til parametrlari (guruh chuqurligidan qat'i nazar)
                        when (w) {
                            "ansicpg" -> if (num != null) cp = num
                            "paperw" -> if (num != null && num > 0) page.w = num
                            "paperh" -> if (num != null && num > 0) page.h = num
                            "margl" -> if (num != null) page.l = num
                            "margr" -> if (num != null) page.r = num
                            "margt" -> if (num != null) page.t = num
                            "margb" -> if (num != null) page.b = num
                        }
                        if (st.dest == "fonttbl") {
                            if (w == "f" && num != null) tmpFont = num
                        } else if (st.dest == "colortbl") {
                            when (w) { "red" -> cr = num ?: 0; "green" -> cg = num ?: 0; "blue" -> cb = num ?: 0 }
                        } else if (!st.skip) {
                            when (w) {
                                "par", "sect" -> endPar()
                                "pard" -> { jc = "left"; inTbl = false }
                                "plain" -> { st.b = false; st.i = false; st.u = false; st.s = false; st.fs = 0; st.cf = 0 }
                                "b" -> st.b = on
                                "i" -> st.i = on
                                "ul", "uld", "uldb", "ulw" -> st.u = on
                                "ulnone" -> st.u = false
                                "strike" -> st.s = on
                                "fs" -> st.fs = num ?: 0
                                "cf" -> st.cf = num ?: 0
                                "f" -> st.f = num ?: -1
                                "qc" -> jc = "center"
                                "qr" -> jc = "right"
                                "qj" -> jc = "both"
                                "ql" -> jc = "left"
                                "tab" -> emit("\t")
                                "line" -> emit("\n")
                                "page" -> emit("\u000C")
                                "emdash" -> emit("—")
                                "endash" -> emit("–")
                                "bullet" -> emit("•")
                                "lquote" -> emit("‘")
                                "rquote" -> emit("’")
                                "ldblquote" -> emit("“")
                                "rdblquote" -> emit("”")
                                "intbl" -> inTbl = true
                                "cell" -> { inTbl = true; endCell() }
                                "row" -> { endRow(); inTbl = false }
                                "uc" -> st.uc = num ?: 1
                                "u" -> {
                                    if (num != null) {
                                        val cpnt = if (num < 0) num + 65536 else num
                                        emit(cpnt.toChar().toString())
                                        pendingSkip = st.uc
                                    }
                                }
                            }
                        }
                    }
                }
                '\r', '\n' -> i++
                else -> {
                    if (st.skip) { i++ }
                    else if (st.dest == "fonttbl") { if (c == ';') { if (tmpFont >= 0 && fontName.isNotBlank()) fonts[tmpFont] = fontName.toString().trim(); fontName.setLength(0) } else fontName.append(c); i++ }
                    else if (st.dest == "colortbl") {
                        if (c == ';') colors.add(String.format("%02X%02X%02X", cr and 255, cg and 255, cb and 255).also { cr = 0; cg = 0; cb = 0 })
                        i++
                    } else {
                        var j = i
                        while (j < n && s[j] != '\\' && s[j] != '{' && s[j] != '}' && s[j] != '\r' && s[j] != '\n') j++
                        val chunk = s.substring(i, j)
                        emit(if (chunk.any { it.code > 127 }) String(chunk.toByteArray(Charsets.ISO_8859_1), cs()) else chunk)
                        i = j
                    }
                }
            }
        }
        if (segs.isNotEmpty()) endPar()
        flushTable()
        // jadval ichida yopilmagan katak bo'lsa
        return DocxGen.build(blocks, page)
    }

    // ------------------------------------------------------------------ DOC (Word 97-2003, OLE2)

    private class Cfb(val d: ByteArray) {
        val bb: ByteBuffer = ByteBuffer.wrap(d).order(ByteOrder.LITTLE_ENDIAN)
        val ss = 1 shl bb.getShort(30).toInt()
        val mss = 1 shl bb.getShort(32).toInt()
        val fat = ArrayList<Int>()
        val dir = ArrayList<DirEnt>()
        var mini: ByteArray = ByteArray(0)
        val miniFat = ArrayList<Int>()
        val cutoff = bb.getInt(56)

        class DirEnt(val name: String, val type: Int, val start: Int, val size: Long)

        init {
            val difat = ArrayList<Int>()
            for (k in 0 until 109) { val v = bb.getInt(76 + 4 * k); if (v >= 0) difat.add(v) }
            var ds = bb.getInt(68)
            var dn = bb.getInt(72)
            while (dn > 0 && ds >= 0) {
                val off = sectOff(ds)
                for (k in 0 until ss / 4 - 1) { val v = bb.getInt(off + 4 * k); if (v >= 0) difat.add(v) }
                ds = bb.getInt(off + ss - 4); dn--
            }
            for (sec in difat) {
                val off = sectOff(sec)
                if (off + ss > d.size) continue
                for (k in 0 until ss / 4) fat.add(bb.getInt(off + 4 * k))
            }
            val dirBytes = chain(bb.getInt(48))
            val db = ByteBuffer.wrap(dirBytes).order(ByteOrder.LITTLE_ENDIAN)
            var p = 0
            while (p + 128 <= dirBytes.size) {
                val nl = db.getShort(p + 64).toInt() and 0xFFFF
                val name = if (nl >= 2) String(dirBytes, p, nl - 2, Charsets.UTF_16LE) else ""
                dir.add(DirEnt(name, dirBytes[p + 66].toInt(), db.getInt(p + 116), db.getInt(p + 120).toLong() and 0xFFFFFFFFL))
                p += 128
            }
            val root = dir.firstOrNull()
            if (root != null && root.start >= 0) mini = chain(root.start).let { if (it.size > root.size) it.copyOf(root.size.toInt()) else it }
            val mf = bb.getInt(60)
            if (mf >= 0) {
                val mb = ByteBuffer.wrap(chain(mf)).order(ByteOrder.LITTLE_ENDIAN)
                for (k in 0 until mb.capacity() / 4) miniFat.add(mb.getInt(4 * k))
            }
        }

        fun sectOff(sec: Int): Int = (if (ss >= 4096) ss else 512) + sec * ss

        fun chain(start: Int): ByteArray {
            val out = java.io.ByteArrayOutputStream()
            var s = start
            var guard = 0
            while (s >= 0 && s < fat.size && guard++ < 10_000_000) {
                val off = sectOff(s)
                if (off + ss > d.size) { if (off < d.size) out.write(d, off, d.size - off); break }
                out.write(d, off, ss)
                s = fat[s]
            }
            return out.toByteArray()
        }

        fun stream(name: String): ByteArray? {
            val e = dir.firstOrNull { it.type == 2 && it.name == name } ?: return null
            if (e.size < cutoff) {
                val out = java.io.ByteArrayOutputStream()
                var s = e.start
                var guard = 0
                while (s >= 0 && s < miniFat.size && guard++ < 10_000_000) {
                    val off = s * mss
                    if (off + mss > mini.size) break
                    out.write(mini, off, mss)
                    s = miniFat[s]
                }
                val all = out.toByteArray()
                return if (all.size > e.size) all.copyOf(e.size.toInt()) else all
            }
            val all = chain(e.start)
            return if (all.size > e.size) all.copyOf(e.size.toInt()) else all
        }
    }

    fun docToDocx(bytes: ByteArray): ByteArray {
        try {
            return docToDocxStrict(bytes)
        } catch (e: IllegalStateException) {
            if ((e.message ?: "").contains("Parol")) throw e
            return scrapeDoc(bytes)
        } catch (e: Throwable) {
            return scrapeDoc(bytes)
        }
    }

    private fun docToDocxStrict(bytes: ByteArray): ByteArray {
        val cfb = try { Cfb(bytes) } catch (e: Exception) { throw IllegalStateException("DOC fayli buzilgan.") }
        val wd = cfb.stream("WordDocument") ?: throw IllegalStateException("Bu Word hujjati emas.")
        val w = ByteBuffer.wrap(wd).order(ByteOrder.LITTLE_ENDIAN)
        if ((w.getShort(0).toInt() and 0xFFFF) != 0xA5EC) throw IllegalStateException("DOC formati tanilmadi.")
        val nFib = w.getShort(2).toInt() and 0xFFFF
        val flags = w.getShort(10).toInt() and 0xFFFF
        if (flags and 0x0100 != 0) throw IllegalStateException("Parol bilan himoyalangan DOC fayllari qo'llab-quvvatlanmaydi.")
        val text = StringBuilder()
        if (nFib < 0xC1) {
            val fcMin = w.getInt(24); val fcMac = w.getInt(28)
            if (fcMin in 0 until wd.size && fcMac > fcMin) {
                text.append(String(wd, fcMin, minOf(fcMac, wd.size) - fcMin, Charset.forName("windows-1252")))
            }
        } else {
            val ccpText = w.getInt(76)
            val fcClx = w.getInt(154 + 33 * 8)
            val lcbClx = w.getInt(154 + 33 * 8 + 4)
            val tbl = cfb.stream(if (flags and 0x0200 != 0) "1Table" else "0Table")
                ?: throw IllegalStateException("DOC jadval oqimi topilmadi.")
            val t = ByteBuffer.wrap(tbl).order(ByteOrder.LITTLE_ENDIAN)
            var p = fcClx
            val end = minOf(fcClx + lcbClx, tbl.size)
            while (p < end && (tbl[p].toInt() and 0xFF) == 1) { p += 3 + (t.getShort(p + 1).toInt() and 0xFFFF) }
            if (p >= end || (tbl[p].toInt() and 0xFF) != 2) throw IllegalStateException("DOC matn jadvali topilmadi.")
            val lcb = t.getInt(p + 1)
            val plc = p + 5
            val cnt = (lcb - 4) / 12
            var remaining = ccpText
            for (k in 0 until cnt) {
                val cp0 = t.getInt(plc + 4 * k)
                val cp1 = t.getInt(plc + 4 * (k + 1))
                val pcd = plc + 4 * (cnt + 1) + 8 * k
                val fcv = t.getInt(pcd + 2)
                val len = minOf(cp1 - cp0, remaining)
                if (len <= 0) continue
                if (fcv and 0x40000000 != 0) {
                    val off = (fcv and 0x3FFFFFFF) / 2
                    if (off >= 0 && off + len <= wd.size) text.append(String(wd, off, len, Charset.forName("windows-1252")))
                } else {
                    val off = fcv and 0x3FFFFFFF
                    if (off >= 0 && off + len * 2 <= wd.size) text.append(String(wd, off, len * 2, Charsets.UTF_16LE))
                }
                remaining -= len
                if (remaining <= 0) break
            }
        }
        return DocxGen.build(docBlocks(text.toString()), Page())
    }

    private fun docBlocks(raw: String): List<Blk> {
        // maydon kodlarini olib tashlaymiz: \u0013 kod \u0014 natija \u0015
        val clean = StringBuilder()
        var depth = 0
        val inCode = ArrayList<Boolean>()
        for (ch in raw) {
            when (ch) {
                '\u0013' -> { inCode.add(true) }
                '\u0014' -> { if (inCode.isNotEmpty()) inCode[inCode.size - 1] = false }
                '\u0015' -> { if (inCode.isNotEmpty()) inCode.removeAt(inCode.size - 1) }
                else -> if (inCode.none { it }) clean.append(ch)
            }
        }
        depth = 0
        val blocks = ArrayList<Blk>()
        val rows = ArrayList<List<List<Par>>>()
        var cells = ArrayList<List<Par>>()
        var cellPars = ArrayList<Par>()
        val sb = StringBuilder()
        var expectedCols = 0
        var lastWasCellEnd = false

        fun par(t: String): Par {
            val f = Fmt()
            return Par(if (t.isEmpty()) emptyList() else listOf(Seg(f, StringBuilder(t))), "left")
        }
        fun flushTable() {
            if (rows.isNotEmpty()) { blocks.add(BTbl(ArrayList(rows))); rows.clear() }
            cells = ArrayList(); cellPars = ArrayList(); expectedCols = 0
        }
        for (ch in clean) {
            when (ch) {
                '\r' -> {
                    val pr = par(sb.toString()); sb.setLength(0)
                    if (cellPars.isNotEmpty() || cells.isNotEmpty() && !lastWasCellEnd) cellPars.add(pr)
                    else { flushTable(); blocks.add(BPar(pr)) }
                    lastWasCellEnd = false
                }
                '\u0007' -> {
                    if (sb.isEmpty() && cellPars.isEmpty() && lastWasCellEnd && (expectedCols == 0 || cells.size >= expectedCols)) {
                        // qator oxiri
                        if (expectedCols == 0) expectedCols = cells.size
                        rows.add(cells); cells = ArrayList(); lastWasCellEnd = false
                    } else {
                        cellPars.add(par(sb.toString())); sb.setLength(0)
                        cells.add(cellPars); cellPars = ArrayList()
                        lastWasCellEnd = true
                    }
                }
                '\u000B' -> sb.append('\n')
                '\u000C' -> sb.append('\u000C')
                '\u0001', '\u0008', '\u001F' -> {}
                '\u001E' -> sb.append('-')
                else -> {
                    if (lastWasCellEnd && ch != '\u0007') {
                        // yangi katak/qator matni boshlandi
                    }
                    sb.append(ch)
                }
            }
        }
        if (sb.isNotEmpty()) { flushTable(); blocks.add(BPar(par(sb.toString()))) }
        flushTable()
        return blocks
    }
}

/** Oddiy model -> DOCX paketi. */
object DocxGen {
    private fun clean(s: String): String {
        val sb = StringBuilder()
        for (ch in s) if (ch == '\t' || ch == '\n' || ch == '\u000C' || ch.code >= 0x20) sb.append(ch)
        return sb.toString()
    }

    private fun runs(p: Legacy.Par): String {
        val sb = StringBuilder()
        for (seg in p.segs) {
            val f = seg.f
            val rpr = StringBuilder()
            if (f.font != null) rpr.append("<w:rFonts w:ascii=\"").append(escHtml(f.font!!)).append("\" w:hAnsi=\"").append(escHtml(f.font!!)).append("\" w:cs=\"").append(escHtml(f.font!!)).append("\"/>")
            if (f.b) rpr.append("<w:b/>")
            if (f.i) rpr.append("<w:i/>")
            if (f.s) rpr.append("<w:strike/>")
            if (f.color != null && f.color!!.isNotEmpty()) rpr.append("<w:color w:val=\"").append(f.color).append("\"/>")
            if (f.sz > 0) rpr.append("<w:sz w:val=\"").append(f.sz).append("\"/>")
            if (f.u) rpr.append("<w:u w:val=\"single\"/>")
            val rp = if (rpr.isEmpty()) "" else "<w:rPr>$rpr</w:rPr>"
            val txt = clean(seg.text.toString())
            var buf = StringBuilder()
            fun flush() {
                if (buf.isNotEmpty()) {
                    sb.append("<w:r>").append(rp).append("<w:t xml:space=\"preserve\">").append(escHtml(buf.toString()).replace("&quot;", "\"")).append("</w:t></w:r>")
                    buf = StringBuilder()
                }
            }
            for (ch in txt) {
                when (ch) {
                    '\t' -> { flush(); sb.append("<w:r>").append(rp).append("<w:tab/></w:r>") }
                    '\n' -> { flush(); sb.append("<w:r>").append(rp).append("<w:br/></w:r>") }
                    '\u000C' -> { flush(); sb.append("<w:r><w:br w:type=\"page\"/></w:r>") }
                    else -> buf.append(ch)
                }
            }
            flush()
        }
        return sb.toString()
    }

    private fun para(p: Legacy.Par): String {
        val jc = when (p.jc) { "center" -> "<w:pPr><w:jc w:val=\"center\"/></w:pPr>"; "right" -> "<w:pPr><w:jc w:val=\"right\"/></w:pPr>"; "both" -> "<w:pPr><w:jc w:val=\"both\"/></w:pPr>"; else -> "" }
        return "<w:p>$jc${runs(p)}</w:p>"
    }

    fun build(blocks: List<Legacy.Blk>, pg: Legacy.Page): ByteArray {
        val contentW = (pg.w - pg.l - pg.r).coerceAtLeast(2000)
        val body = StringBuilder()
        for (b in blocks) {
            when (b) {
                is Legacy.BPar -> body.append(para(b.p))
                is Legacy.BTbl -> {
                    val cols = b.rows.maxOf { it.size }.coerceAtLeast(1)
                    val cw = contentW / cols
                    body.append("<w:tbl><w:tblPr><w:tblW w:w=\"0\" w:type=\"auto\"/><w:tblBorders>")
                    for (side in listOf("top", "left", "bottom", "right", "insideH", "insideV"))
                        body.append("<w:$side w:val=\"single\" w:sz=\"4\" w:space=\"0\" w:color=\"000000\"/>")
                    body.append("</w:tblBorders></w:tblPr><w:tblGrid>")
                    repeat(cols) { body.append("<w:gridCol w:w=\"$cw\"/>") }
                    body.append("</w:tblGrid>")
                    for (row in b.rows) {
                        body.append("<w:tr>")
                        for (cell in row) {
                            body.append("<w:tc><w:tcPr><w:tcW w:w=\"$cw\" w:type=\"dxa\"/></w:tcPr>")
                            if (cell.isEmpty()) body.append("<w:p/>") else cell.forEach { body.append(para(it)) }
                            body.append("</w:tc>")
                        }
                        body.append("</w:tr>")
                    }
                    body.append("</w:tbl><w:p/>")
                }
            }
        }
        if (body.isEmpty()) body.append("<w:p/>")
        body.append("<w:sectPr><w:pgSz w:w=\"${pg.w}\" w:h=\"${pg.h}\"/><w:pgMar w:top=\"${pg.t}\" w:right=\"${pg.r}\" w:bottom=\"${pg.b}\" w:left=\"${pg.l}\" w:header=\"708\" w:footer=\"708\" w:gutter=\"0\"/></w:sectPr>")
        val xml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
        val types = xml + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
            "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>" +
            "<Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
            "<Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/></Types>"
        val rels = xml + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
            "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/></Relationships>"
        val doc = xml + "<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body>$body</w:body></w:document>"
        return writePackage(linkedMapOf(
            "[Content_Types].xml" to types.toByteArray(),
            "_rels/.rels" to rels.toByteArray(),
            "word/document.xml" to doc.toByteArray()
        ))
    }
}
