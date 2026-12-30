plugins { id("com.android.application") }
android {
  namespace = "com.jessechance.cull"
  compileSdk = 36
  defaultConfig {
    applicationId = "com.jessechance.cull"
    minSdk = 31
    targetSdk = 34   // 34: no forced edge-to-edge, classic back button
    versionCode = ((System.currentTimeMillis() / 60000L) - 29454240L).toInt()   // every build is newer than the last
    versionName = "1." + versionCode
  }
  signingConfigs { getByName("debug") { storeFile = rootDir.resolve("cull.keystore"); storePassword = "android"; keyAlias = "glasses"; keyPassword = "android" } }
  compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}
