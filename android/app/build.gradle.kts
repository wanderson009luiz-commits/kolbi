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
    // O celular dele é arm64; o x86_64 é o emulador dos testes. Bibliotecas apertadas no pacote: um terço do tamanho para baixar.
    splits.abi { isEnable = true; reset(); include("arm64-v8a", "x86_64"); isUniversalApk = false }
    packaging.jniLibs { useLegacyPackaging = true; excludes += setOf("**/libsherpa-onnx-c-api.so", "**/libsherpa-onnx-cxx-api.so") }
    lint { abortOnError = true; disable += setOf("OldTargetApi", "GradleDependency") }
}

// A cabeça de reserva: o pensamento (LiteRT-LM, do Google) e o ouvido com a voz (sherpa-onnx; não está no Maven, a montagem baixa).
dependencies {
    implementation("com.google.ai.edge.litertlm:litertlm-android:0.21.0")
    implementation(files("libs/sherpa-onnx.aar"))
}
