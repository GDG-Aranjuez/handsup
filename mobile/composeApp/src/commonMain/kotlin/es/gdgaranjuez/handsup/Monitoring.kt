package es.gdgaranjuez.handsup

import es.gdgaranjuez.handsup.domain.ErrorReporter

/** Errors the app handles itself. Null (no crash reporting) until the platform installs a sink. */
internal var errorReporter: ErrorReporter? = null

/** Called by each app once its crash SDK has started. */
fun installErrorSink(send: (message: String, code: String?) -> Unit) {
    errorReporter = ErrorReporter(send)
}
