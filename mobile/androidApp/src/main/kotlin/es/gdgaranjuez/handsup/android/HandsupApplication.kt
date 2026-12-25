package es.gdgaranjuez.handsup.android

import android.app.Application
import dev.gitlive.firebase.Firebase
import dev.gitlive.firebase.FirebaseOptions
import dev.gitlive.firebase.initialize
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
        }
    }
}
