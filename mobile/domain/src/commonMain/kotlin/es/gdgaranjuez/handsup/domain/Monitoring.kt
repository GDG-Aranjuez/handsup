package es.gdgaranjuez.handsup.domain

// What may leave the device in a crash report. Same rules as web/src/lib/monitoring.ts.
private val email = Regex("""[\w.+-]+(@|%40)[\w-]+(\.[\w-]+)+""")
private val speakerLink = Regex("""(/speaker/[^/\s?#]+/[^/\s?#]+/)[^/\s?#]+""")
private val speakerKeyDoc = Regex("""(speakerKeys/)[^/\s?#]+""")

fun scrubText(text: String): String = text
    .replace(speakerLink, "$1[key]")
    .replace(speakerKeyDoc, "$1[key]")
    .replace(email, "[email]")

/** Sends handled errors to [send]. A spent quota is sent once, so it cannot use up the crash reporter's too. */
class ErrorReporter(private val send: (message: String, code: String?) -> Unit) {
    private var quotaSent = false

    fun report(message: String, code: String?) {
        if (code == "quota") {
            if (quotaSent) return
            quotaSent = true
        }
        send(scrubText(message), code)
    }
}
