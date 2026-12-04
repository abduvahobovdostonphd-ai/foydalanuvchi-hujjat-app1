package uz.hujjat.app

import org.w3c.dom.Document
import org.w3c.dom.Element
import org.w3c.dom.Node
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream
import javax.xml.parsers.DocumentBuilderFactory
import javax.xml.transform.OutputKeys
import javax.xml.transform.TransformerFactory
import javax.xml.transform.dom.DOMSource
import javax.xml.transform.stream.StreamResult

/** OOXML (DOCX/XLSX/PPTX) bilan ishlash uchun umumiy yordamchilar. */
object Ns {
    const val W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
    const val R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    const val A = "http://schemas.openxmlformats.org/drawingml/2006/main"
    const val P = "http://schemas.openxmlformats.org/presentationml/2006/main"
    const val S = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
}

fun parseXml(bytes: ByteArray): Document {
    val f = DocumentBuilderFactory.newInstance()
    f.isNamespaceAware = true
    return f.newDocumentBuilder().parse(ByteArrayInputStream(bytes))
}

fun Document.toBytes(): ByteArray {
    this.xmlStandalone = true
    val t = TransformerFactory.newInstance().newTransformer()
    t.setOutputProperty(OutputKeys.ENCODING, "UTF-8")
    t.setOutputProperty(OutputKeys.INDENT, "no")
    val out = ByteArrayOutputStream()
    t.transform(DOMSource(this), StreamResult(out))
    return out.toByteArray()
}

fun Node.elements(): List<Element> {
    val out = ArrayList<Element>()
    var c = firstChild
    while (c != null) {
        if (c is Element) out.add(c)
        c = c.nextSibling
    }
    return out
}

fun Element.kids(local: String): List<Element> = elements().filter { it.localName == local }
fun Element.kid(local: String): Element? = elements().firstOrNull { it.localName == local }
fun Element.attrAny(local: String): String? {
    val a = attributes
    for (i in 0 until a.length) {
        val n = a.item(i)
        if ((n.localName ?: n.nodeName.substringAfter(':')) == local) return n.nodeValue
    }
    return null
}

fun Element.descendants(local: String): List<Element> {
    val out = ArrayList<Element>()
    fun walk(e: Element) {
        for (k in e.elements()) {
            if (k.localName == local) out.add(k)
            walk(k)
        }
    }
    walk(this)
    return out
}

/** ZIP paketini xotiraga o'qiydi (tartib saqlanadi). */
fun readPackage(bytes: ByteArray): LinkedHashMap<String, ByteArray> {
    val out = LinkedHashMap<String, ByteArray>()
    ZipInputStream(ByteArrayInputStream(bytes)).use { z ->
        var e = z.nextEntry
        while (e != null) {
            if (!e.isDirectory) out[e.name] = z.readBytes()
            e = z.nextEntry
        }
    }
    return out
}

fun writePackage(parts: Map<String, ByteArray>): ByteArray {
    val bo = ByteArrayOutputStream()
    ZipOutputStream(bo).use { z ->
        // [Content_Types].xml birinchi bo'lishi kerak
        val ordered = parts.entries.sortedBy { if (it.key == "[Content_Types].xml") 0 else 1 }
        for ((name, data) in ordered) {
            z.putNextEntry(ZipEntry(name))
            z.write(data)
            z.closeEntry()
        }
    }
    return bo.toByteArray()
}

/** word/_rels/document.xml.rels kabi fayldan id -> (target, mode) xaritasi. */
fun readRels(bytes: ByteArray?): Map<String, Pair<String, String>> {
    if (bytes == null) return emptyMap()
    val doc = parseXml(bytes)
    val out = HashMap<String, Pair<String, String>>()
    for (r in doc.documentElement.elements()) {
        out[r.getAttribute("Id")] = r.getAttribute("Target") to r.getAttribute("TargetMode")
    }
    return out
}

/** Nisbiy yo'lni (../media/a.png) paket ichidagi to'liq yo'lga aylantiradi. */
fun resolvePath(baseDir: String, target: String): String {
    if (target.startsWith("/")) return target.removePrefix("/")
    val parts = ArrayList<String>()
    if (baseDir.isNotEmpty()) parts.addAll(baseDir.split('/').filter { it.isNotEmpty() })
    for (seg in target.split('/')) {
        when (seg) {
            "", "." -> {}
            ".." -> if (parts.isNotEmpty()) parts.removeAt(parts.size - 1)
            else -> parts.add(seg)
        }
    }
    return parts.joinToString("/")
}

fun escHtml(s: String): String =
    s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")

fun mimeOfImage(path: String): String? = when (path.substringAfterLast('.', "").lowercase()) {
    "png" -> "image/png"
    "jpg", "jpeg" -> "image/jpeg"
    "gif" -> "image/gif"
    "bmp" -> "image/bmp"
    "webp" -> "image/webp"
    "svg" -> "image/svg+xml"
    else -> null
}

fun dataUri(mime: String, bytes: ByteArray): String =
    "data:$mime;base64," + android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
