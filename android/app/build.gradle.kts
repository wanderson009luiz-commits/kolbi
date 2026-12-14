plugins { id("com.android.application") }

// O número da versão é o número da montagem no GitHub: sempre sobe.
val montagem = (System.getenv("KOLBI_MONTAGEM") ?: "1").toInt()
val chave: String? = System.getenv("KOLBI_CHAVE_ARQUIVO")

android {
    namespace = "br.kolbi.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "br.kolbi.app"
        minSdk = 29
        targetSdk = 35
        versionCode = montagem
        versionName = "1.$montagem"
    }
    if (chave != null) {
        signingConfigs.create("kolbi") {
            storeFile = file(chave)
            storePassword = System.getenv("KOLBI_CHAVE_SENHA")
            keyAlias = "kolbi"
            keyPassword = System.getenv("KOLBI_CHAVE_SENHA")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("kolbi") ?: signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    lint { abortOnError = true; disable += setOf("OldTargetApi", "GradleDependency") }
}
