# SABS Kendaraan — PWA (GitHub Pages + Apps Script)

## A. Backend (Apps Script) — sekali saja
1. Buka project Google Apps Script Anda, ganti seluruh isi `Code.gs` dengan file `Code.gs` dari folder ini.
   - `Code.gs` sudah mencakup `doGet(e)` (dual-mode: `?health=1` / tanpa `Index.html` mengembalikan JSON health-check, atau menyajikan `Index.html` jika ada) dan `doPost(e)` untuk permintaan dari GitHub Pages.
   - Jangan menempelkan script `sabsSetup`/`sabsAddUser` terpisah karena akan bentrok dengan fungsi `apiLogin`/`apiInit`/`apiFxInit` di `Code.gs`.
2. Jalankan fungsi `setupDatabase()` sekali dari editor Apps Script (cek **Execution log** jika akun `admin` baru dibuat untuk melihat PIN awal).
3. Deploy > **Manage deployments** > Edit > **New version** > Deploy.
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
4. Jika Anda membuat deployment baru dan URL `/exec` berubah, perbarui `DEFAULT_API_URL` di `api.js` (atau gunakan tombol **Atur API** di halaman login).

## B. Frontend (GitHub Pages)
1. Upload seluruh file frontend (`index.html`, `api.js`, `fixes.js`, `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`) ke repository GitHub branch `main`.
2. Di GitHub: **Settings** > **Pages** > Source: *Deploy from a branch* > `main` / `(root)`.
3. Buka alamat GitHub Pages (`https://USERNAME.github.io/sabs-kendaraan/`). Indikator di kartu login akan menampilkan **API terhubung** jika deployment Apps Script sudah versi terbaru.

## C. Pasang di HP
- **Android (Chrome):** buka alamat Pages > menu ⋮ > *Instal aplikasi* / *Tambahkan ke layar utama*.
- **iPhone (Safari):** Bagikan > *Tambah ke Layar Utama*.

## Catatan
- Login berlaku 6 jam (batas cache Apps Script); diperpanjang otomatis tiap 30 menit saat ada aktivitas.
- Setiap kali memperbarui file di GitHub, naikkan versi `V` di `sw.js` (saat ini `sabs-v5`) agar browser/HP mengambil versi terbaru.
