# Semangat Sayang v11: panduan deploy & host

## Kenapa tidak bisa lagi drag-and-drop zip?
Fitur host (pantau progres, notifikasi online, pengingat) butuh **Netlify Functions + Blobs**.
Drag-and-drop tidak memasang dependensi fungsi, jadi situs jalan tapi fitur host tidak aktif
(aplikasi tetap aman: ia hanya menampilkan "Server host belum aktif").
Solusinya sekali saja: hubungkan ke GitHub. Setelah itu **setiap update otomatis tayang**.

## Setup sekali saja (±5 menit)
1. Buat repo GitHub baru (boleh *private*), lalu upload seluruh isi folder ini ke repo.
2. Di Netlify: **Add new site → Import an existing project → GitHub →** pilih repo.
   Build command dikosongkan. Publish directory `.` (sudah diatur di `netlify.toml`). Klik **Deploy**.
3. Buka situsnya, ketuk **👑 Masuk sebagai host**. Karena belum ada kode, aplikasi meminta kamu
   memilih 4–8 emoji rahasia (dua kali). **Lakukan ini segera** setelah deploy, siapa yang pertama mengatur
   emoji itulah hostnya.
   (Alternatif aman: di Netlify → Site configuration → Environment variables, buat `HOST_CODE` berisi
   emoji, mis. `🌸🌙⭐💖`. Emoji yang tersedia: 🌸🌙⭐🔥💖🍙🦊🐱🍓🎐🐼🦋🍡🐰🐜🍵.)
4. Di HP host dan HP member: **pasang ke Layar Utama** (iPhone wajib lewat Safari → Bagikan → Tambah ke
   Layar Utama, lalu buka dari ikonnya). Di host ketuk **Aktifkan notifikasi**; di member buka
   **Kartu → Pengingat & Host → Aktifkan pengingat**.

## Update berikutnya
Cukup `git push` (atau minta Claude mendorong perubahan ke repo yang sama): Netlify membangun ulang otomatis.
Pelajar yang sudah memasang aplikasi mendapat versi baru saat membukanya (service worker `ss-v11`;
naikkan angkanya di `sw.js` setiap ada perubahan file statis).

## Cara kerjanya
- Member: menulis nama → progres (XP, streak, hafal, riwayat 28 hari) dikirim ke server tiap 60 detik saat
  aplikasi terbuka. Tab ditutup → langsung tampil offline di host.
- Host: login emoji → dashboard (online/offline, terakhir aktif, XP, streak, "sudah N hari belum belajar").
  Notifikasi "💚 X online" dan "🥺 X sudah N hari belum belajar" dikirim lewat Web Push (juga saat app tertutup).
- Pengingat otomatis: fungsi terjadwal tiap jam (08.00–21.00 WIB) mengirim pengingat ke member yang tidak
  belajar ≥ 2 hari, maksimal sekali sehari, dan memberi tahu host. Fungsi terjadwal hanya berjalan di deploy produksi.
- Tanpa server pun, member tetap melihat banner "sudah N hari tidak belajar" di dalam aplikasi.

## Pengaturan opsional (Environment variables)
| Nama | Fungsi | Bawaan |
|---|---|---|
| `HOST_CODE` | emoji host (menggantikan pengaturan di aplikasi) | belum diatur |
| `INACTIVE_DAYS` | batas hari tidak belajar untuk pengingat | 2 |
| `TZ_OFFSET` | selisih jam dari UTC untuk jam pengingat | 7 (WIB) |

## Keamanan
- 5 kali salah emoji → terkunci 15 menit. Emoji disimpan ter-hash (scrypt), sesi host berlaku 30 hari
  dan putus otomatis bila emoji diganti (tombol 🔑).
- Member hanya mengirim progres belajarnya sendiri dan diberi tahu bahwa host bisa melihatnya.

## Berkas penting
`index.html` aplikasi · `online.js` member/host · `lyrics.js` lirik · `sw.js` offline & push ·
`netlify/functions/*` server (`sync`, `host`, `pengingat`) · `netlify/lib/*` logika bersama & Web Push.
