import SwiftUI
import FirebaseCore
import ComposeApp
import Sentry

/// Build-time configuration lives in Config.xcconfig and reaches the app through Info.plist.
enum Config {
    private static func string(_ key: String) -> String {
        (Bundle.main.object(forInfoDictionaryKey: key) as? String) ?? ""
    }
    static var useEmulator: Bool { string("HandsupUseEmulator") == "YES" }
    static var emulatorHost: String { string("HandsupEmulatorHost") }
    static var defaultEvent: String { string("HandsupDefaultEvent") }
    static var webBaseUrl: String { string("HandsupWebBaseUrl") }
    static var firebaseAppId: String { string("HandsupFirebaseAppId") }
    static var firebaseApiKey: String { string("HandsupFirebaseApiKey") }
    static var firebaseProjectId: String { string("HandsupFirebaseProjectId") }
    static var firebaseSenderId: String { string("HandsupFirebaseSenderId") }
    static var sentryDsn: String { string("HandsupSentryDsn") }
}

@main
struct iOSApp: App {
    init() {
        if !Config.sentryDsn.isEmpty {
            SentrySDK.start { options in
                options.dsn = Config.sentryDsn
                options.sendDefaultPii = false
                options.beforeSend = { event in
                    if let formatted = event.message?.formatted {
                        event.message = SentryMessage(formatted: IosEntryKt.scrubForReport(text: formatted))
                    }
                    event.exceptions?.forEach { $0.value = $0.value.map { IosEntryKt.scrubForReport(text: $0) } }
                    return event
                }
                options.beforeBreadcrumb = { crumb in
                    crumb.message = crumb.message.map { IosEntryKt.scrubForReport(text: $0) }
                    return crumb
                }
            }
            MonitoringKt.installErrorSink { message, code in
                SentrySDK.capture(message: message) { scope in
                    if let code { scope.setTag(value: code, key: "code") }
                }
            }
        }
        // Options come from build settings, so no GoogleService-Info.plist is needed.
        let options = FirebaseOptions(googleAppID: Config.firebaseAppId, gcmSenderID: Config.firebaseSenderId)
        options.apiKey = Config.firebaseApiKey
        options.projectID = Config.firebaseProjectId
        FirebaseApp.configure(options: options)
    }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .ignoresSafeArea(.keyboard)
        }
    }
}
