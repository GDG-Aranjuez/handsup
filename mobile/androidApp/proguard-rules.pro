# R8 rules on top of proguard-android-optimize.txt and the libraries' own consumer rules.
# Verify a change by running a release build on a device: a quiet build proves nothing.

# kotlinx.serialization: GitLive decodes Firestore documents through generated serializers.
-keepattributes *Annotation*, InnerClasses, Signature, SourceFile, LineNumberTable
-keepclassmembers class es.gdgaranjuez.handsup.** { *** Companion; }
-keepclasseswithmembers class es.gdgaranjuez.handsup.** { kotlinx.serialization.KSerializer serializer(...); }
-keep,includedescriptorclasses class es.gdgaranjuez.handsup.**$$serializer { *; }

# Credential Manager finds the Play services provider by reflection (Google sign-in).
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** { *; }
