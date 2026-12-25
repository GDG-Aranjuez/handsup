package es.gdgaranjuez.handsup.android

import android.app.Application
import dev.gitlive.firebase.Firebase
import dev.gitlive.firebase.FirebaseOptions
import dev.gitlive.firebase.initialize
import es.gdgaranjuez.handsup.domain.scrubText
import es.gdgaranjuez.handsup.installErrorSink
import io.sentry.Sentry
import io.sentry.SentryOptions
import io.sentry.android.core.SentryAndroid

class HandsupApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        initCrashReporting()
        // Options come from build properties (see androidApp/build.gradle.kts), so no google-services.json is needed.
        Firebase.initialize(
            this,
            FirebaseOptions(
                applicationId = BuildConfig.FIREBASE_APP_ID,
                apiKey = BuildConfig.FIREBASE_API_KEY,
                projectId = BuildConfig.FIREBASE_PROJECT_ID,
            ),
        )
    }

    private fun initCrashReporting() {
        if (BuildConfig.SENTRY_DSN.isEmpty()) return
        SentryAndroid.init(this) { options ->
            options.dsn = BuildConfig.SENTRY_DSN
            options.isSendDefaultPii = false
            options.environment = if (BuildConfig.DEBUG) "debug" else "production"
            options.beforeSend = SentryOptions.BeforeSendCallback { event, _ ->
                event.message?.let { it.formatted = it.formatted?.let(::scrubText) }
                event.exceptions?.forEach { it.value = it.value?.let(::scrubText) }
                event
            }
            options.beforeBreadcrumb = SentryOptions.BeforeBreadcrumbCallback { crumb, _ ->
                crumb.message = crumb.message?.let(::scrubText)
                crumb
            }
        }
        installErrorSink { message, code ->
            Sentry.captureMessage(message) { scope -> code?.let { scope.setTag("code", it) } }
        }
    }
}
