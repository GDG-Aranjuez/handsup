import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import java.util.Properties

plugins {
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.composeCompiler)
    alias(libs.plugins.licensee)
}

licensee {
    allow("Apache-2.0")
    allow("MIT")
    allow("BSD-3-Clause")
    // Google's SDK terms, and two MIT licences published under their own URLs
    allowUrl("https://developer.android.com/studio/terms.html")
    allowUrl("https://developer.android.com/guide/playcore/license")
    allowUrl("https://developer.android.com/google/play/integrity/overview#tos")
    allowUrl("https://golang.org/LICENSE")
    allowUrl("https://rafaellins.mit-license.org/2021/")
    allowUrl("https://spdx.org/licenses/MIT.txt")
}

// Build-time configuration, all optional (defaults target the production Firebase project):
//   ./gradlew :androidApp:assembleDebug -Phandsup.useEmulator=true
//   handsup.firebase.apiKey / appId / projectId, handsup.defaultEvent, handsup.webBaseUrl, handsup.googleWebClientId
fun prop(name: String, default: String): String = (findProperty("handsup.$name") as String?) ?: default

// With -Phandsup.useEmulator=true the demo project is used (that is the project id the emulators serve).
val emulator = prop("useEmulator", "false") == "true"

val keystoreProps = Properties().apply {
    rootProject.file("keystore.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) }
}

android {
    namespace = "es.gdgaranjuez.handsup.android"
    compileSdk = 37

    defaultConfig {
        applicationId = "es.gdgaranjuez.handsup"
        minSdk = 26
        targetSdk = 36
        versionCode = prop("versionCode", "1").toInt()
        versionName = prop("versionName", "0.1.0")

        // Crash reporting is off without a DSN: -Phandsup.sentry.dsn=… (a DSN is not a secret).
        buildConfigField("String", "SENTRY_DSN", "\"${prop("sentry.dsn", "")}\"")
        buildConfigField("boolean", "USE_EMULATOR", prop("useEmulator", "false"))
        buildConfigField("String", "EMULATOR_HOST", "\"${prop("emulatorHost", "10.0.2.2")}\"")
        buildConfigField("String", "FIREBASE_API_KEY", "\"${prop("firebase.apiKey", if (emulator) "demo-key" else "AIzaSyDPkM3wx1CHnHL6xCQcELLoJoB8YawiXmA")}\"")
        buildConfigField("String", "FIREBASE_APP_ID", "\"${prop("firebase.appId", if (emulator) "1:000000000000:android:0000000000000000" else "1:55603056127:android:57079ae1a2e18dd991ebca")}\"")
        buildConfigField("String", "FIREBASE_PROJECT_ID", "\"${prop("firebase.projectId", if (emulator) "handsup-demo" else "handsup-5f58e")}\"")
        buildConfigField("String", "DEFAULT_EVENT", "\"${prop("defaultEvent", "fresonfest-2026")}\"")
        buildConfigField("String", "WEB_BASE_URL", "\"${prop("webBaseUrl", "https://gdg-aranjuez.github.io/handsup")}\"")
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"${prop("googleWebClientId", "55603056127-251mei7hji614ll4dirad43h4085f3vq.apps.googleusercontent.com")}\"")
    }

    buildFeatures { buildConfig = true }

    lint {
        abortOnError = true
        checkDependencies = true
        baseline = file("lint-baseline.xml")
    }

    signingConfigs {
        if (keystoreProps.isNotEmpty()) {
            create("release") {
                storeFile = rootProject.file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions { jvmTarget.set(JvmTarget.JVM_17) }
}

// A release signed with the wrong key cannot be updated, so there is no debug-key fallback.
val hasReleaseKeystore = keystoreProps.isNotEmpty()
tasks.matching { it.name == "packageRelease" || it.name == "packageReleaseBundle" }.configureEach {
    val ok = hasReleaseKeystore
    doFirst { check(ok) { "Release builds need mobile/keystore.properties (see docs/mobile.md)" } }
}

dependencies {
    implementation(libs.sentry.android)
    implementation(projects.composeApp)
    implementation(projects.domain)
    implementation(libs.gitlive.app)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.credentials)
    implementation(libs.androidx.credentials.play)
    implementation(libs.googleid)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.compose.runtime)
}
