plugins {
    alias(libs.plugins.detekt)
    alias(libs.plugins.spotless)
    alias(libs.plugins.kover)
    alias(libs.plugins.licensee) apply false
    alias(libs.plugins.androidApplication) apply false
    alias(libs.plugins.androidMultiplatformLibrary) apply false
    alias(libs.plugins.composeMultiplatform) apply false
    alias(libs.plugins.composeCompiler) apply false
    alias(libs.plugins.kotlinMultiplatform) apply false
    alias(libs.plugins.kotlinSerialization) apply false
}

spotless {
    val rules =
        mapOf(
            "ktlint_standard_max-line-length" to "disabled",
            "ktlint_standard_filename" to "disabled",
            "ktlint_function_naming_ignore_when_annotated_with" to "Composable",
        )
    kotlin {
        target("*/src/**/*.kt")
        targetExclude("**/GeneratedStrings.kt")
        ktlint(libs.versions.ktlint.get()).editorConfigOverride(rules)
    }
    kotlinGradle {
        target("*.gradle.kts", "*/*.gradle.kts")
        ktlint(libs.versions.ktlint.get()).editorConfigOverride(rules)
    }
}

detekt {
    buildUponDefaultConfig = true
    config.setFrom("config/detekt.yml")
    baseline = file("config/detekt-baseline.xml")
    source.setFrom(files("domain/src", "composeApp/src", "androidApp/src"))
}

dependencies {
    detektPlugins(libs.detekt.composeRules)
    kover(projects.domain)
    kover(projects.composeApp)
}

tasks.withType<io.gitlab.arturbosch.detekt.Detekt>().configureEach {
    exclude("**/GeneratedStrings.kt")
}

subprojects {
    if (name != "androidApp") apply(plugin = "org.jetbrains.kotlinx.kover")
}
