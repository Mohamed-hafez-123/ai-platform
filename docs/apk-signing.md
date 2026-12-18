# توقيع الـAPK (Nexora)

## الوضع الحالي
- النسخ اللي بتنزل لمحمد دلوقتي (حتى v1.5.0) متوقّعة بمفتاح **debug** (`~/.android/debug.keystore`).
  أي نسخة جديدة لازم تفضل بنفس المفتاح لحد ما يبقى فيه نشر حقيقي، وإلا هيتطلب إزالة التطبيق
  وتنزيله من الأول.
- مفتاح الإصدار الحقيقي (release keystore) اتولّد يوم ١٨ ديسمبر ٢٠٢٦:
  - alias: `nexora`
  - SHA-256: `59:EA:EC:14:43:8E:4A:23:9E:BE:E4:E9:F3:CB:6E:64:91:5A:22:9E:BE:C2:46:09:D0:66:23:6B:D9:F0:6A:AD`
  - صالح لحد ٢٠٥٤.
- **الملف نفسه وكلمة سره مش في الريبو** (الريبو public: أي حد معاه الملف يقدر يوقّع نسخة باسم التطبيق).
  الملف عند الجهاز اللي بيبني في `keys/nexora-release.jks`، وكلمة السر في الـvault.

## إزاي تبني نسخة موقّعة بمفتاح الإصدار
```bash
export NEXORA_STORE_FILE=/path/to/nexora-release.jks
export NEXORA_STORE_PASSWORD=...      # من الـvault
export NEXORA_KEY_ALIAS=nexora
export NEXORA_KEY_PASSWORD=...        # نفس كلمة السر
cd android && ./gradlew assembleRelease -x lintVitalRelease
```
من غير المتغيّرات دي، البناء بيفضل من غير توقيع وبيتوقّع بعدين بـ`apksigner` زي ما كان.

## التحقق
```bash
apksigner verify --print-certs app/build/outputs/apk/release/app-release.apk
```

## قواعد
1. ممنوع تحط `*.jks` أو `*.keystore` أو كلمة السر في الريبو أو في أي ملف بيتنشر.
2. لو المفتاح ضاع، مش هينفع تحدّث التطبيق على Play؛ لازم نسخة جديدة بـapplicationId جديد.
3. أول نشر حقيقي بمفتاح الإصدار هيتطلب من المستخدم يشيل النسخة القديمة وينزّل الجديدة مرة واحدة.
