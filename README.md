# SABS Kendaraan — PWA (GitHub Pages)

## A. Backend (Apps Script) — sekali saja
1. Buka `Code.gs`, tempel isi `doPost.gs` di bawah fungsi `doGet`.
2. Deploy > Manage deployments > Edit > **New version**. Pastikan: *Execute as = Me*, *Who has access = Anyone*.
3. Salin **Web app URL** (berakhiran `/exec`).

## B. Frontend (GitHub)
1. Buat repository baru (mis. `sabs-kendaraan`), upload semua file di folder ini **+ `index.html`** (lihat langkah 3).
2. Buka `api.js`, ganti `GANTI_DENGAN_ID_DEPLOYMENT` dengan URL dari langkah A.3.
3. Buat `index.html` dari `Index.html` hasil gabungan di Apps Script, lalu tambahkan:

   Di dalam `<head>` (sebelum `<script>` pertama):
   ```html
   <link rel="manifest" href="manifest.webmanifest">
   <link rel="icon" href="icon-192.png">
   <link rel="apple-touch-icon" href="icon-192.png">
   <meta name="apple-mobile-web-app-capable" content="yes">
   <meta name="apple-mobile-web-app-title" content="SABS">
   <script src="api.js"></script>
   ```
   Tepat sebelum `</body>` (setelah skrip utama):
   ```html
   <script src="fixes.js"></script>
   <script>if('serviceWorker' in navigator)addEventListener('load',function(){navigator.serviceWorker.register('sw.js')})</script>
   ```
4. Settings > Pages > Source: *Deploy from a branch* > `main` / `(root)`. Tunggu 1-2 menit; alamatnya `https://USERNAME.github.io/sabs-kendaraan/`.

## C. Pasang di HP
- **Android (Chrome):** buka alamat Pages > menu ⋮ > *Instal aplikasi* / *Tambahkan ke layar utama*.
- **iPhone (Safari):** Bagikan > *Tambah ke Layar Utama*.
- **APK (opsional):** https://www.pwabuilder.com — masukkan alamat Pages, pilih Android.

## Catatan
- Login berlaku 6 jam (batas cache Apps Script); setelah itu masuk ulang.
- Mengubah file di GitHub: naikkan `V` di `sw.js` (mis. `sabs-v2`) agar HP memuat versi baru.
- Siapa pun bisa memanggil URL API, tetapi semua fungsi data tetap butuh token login.
