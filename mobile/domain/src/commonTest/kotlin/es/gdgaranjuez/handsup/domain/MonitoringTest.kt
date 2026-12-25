package es.gdgaranjuez.handsup.domain

import kotlin.test.Test
import kotlin.test.assertEquals

class MonitoringTest {
    @Test
    fun removesEmailAddressesAndSpeakerKeys() {
        assertEquals("invite [email] failed", scrubText("invite ada.lovelace+x@example.com failed"))
        assertEquals("organizers/[email]", scrubText("organizers/ada%40example.com"))
        assertEquals("/speaker/ev/ABCDE/[key]?x=1", scrubText("/speaker/ev/ABCDE/s3cretKey?x=1"))
        assertEquals("speakerKeys/[key] denied", scrubText("speakerKeys/0123456789abcdef0123456789abcdef denied"))
    }

    @Test
    fun sendsScrubbedReportsAndASpentQuotaOnlyOnce() {
        val sent = mutableListOf<Pair<String, String?>>()
        val reporter = ErrorReporter { message, code -> sent += message to code }
        reporter.report("over quota for a@b.es", "quota")
        reporter.report("over quota", "quota")
        reporter.report("boom", null)
        assertEquals(listOf<Pair<String, String?>>("over quota for [email]" to "quota", "boom" to null), sent)
    }
}
