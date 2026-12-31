# Konsep, Skenario, dan Kebutuhan — Sistem Rekonsiliasi EduPay VA

## 0. Kontrol dokumen

| Item | Isi |
|---|---|
| Produk | EduPay VA — rekonsiliasi transaksi Virtual Account sekolah (PSP Winpay) |
| Versi / status | v0.1 DRAFT — belum disetujui siapa pun |
| Tanggal | 31 Des 2026 |
| Sumber | Prototipe HTML/CSS/JS di folder `App Demo Rekon` (diperiksa langsung), serta permintaan perubahan dari pemilik produk selama sesi |
| Cara membaca label | **observed** = terlihat di prototipe atau diuji manual di browser pada sesi ini. **usulan** = rancangan baru, belum disepakati. **belum diverifikasi** = asumsi tentang dunia nyata (format file bank, kontrak fee, kebijakan perusahaan) |
| Yang BUKAN klaim | Tidak ada pengujian otomatis yang dijalankan. Semua kolom bukti uji di bawah berstatus usulan |

Dokumen ini fokus pada **konsep, skenario, dan kebutuhan**. Arsitektur teknis dan pilihan teknologi sengaja tidak dibahas, kecuali yang memengaruhi kebutuhan.

---

## 1. Konteks

### 1.1 Kondisi saat ini (observed)

Prototipe sudah punya menu: Dashboard, Data Sekolah, Data Transaksi, Rekonsiliasi (tab Rekonsiliasi, Pendataan, Fee Disbursement), Data Fee VA (tab Data Fee, Data Fee VA, Data Fee Cashback), Data Master, dan Audit, ditambah login demo `admin` / `admin`.

Alur rekonsiliasi di prototipe: ringkasan bulanan, lalu harian per tanggal, lalu detail transaksi. Ada tab status proses (belum atau sudah diproses), tab Detail Perbedaan, upload data partner per tanggal, match manual dengan pembanding dan bukti, serta penarikan fee dan cashback per sekolah atau sekaligus.

Keterbatasan penting (observed di kode):

- Semua data adalah array JavaScript statis. Status Match atau Tidak Match **ditulis tangan**, bukan hasil perhitungan.
- Upload file hanya menampilkan notifikasi; isi file tidak dibaca.
- Match manual dapat **menimpa nominal sumber** (data PSP). Ini melanggar prinsip rekonsiliasi dan harus diubah (lihat 2.3).
- Login dan log audit hidup di browser; hilang saat halaman dimuat ulang atau bisa dipalsukan.
- Angka di Dashboard, Fee, dan Rekonsiliasi tidak berasal dari sumber yang sama.

### 1.2 Masalah yang diselesaikan

1. Admin keuangan harus tahu **dalam sekali lihat** apakah dana yang masuk lewat VA sudah sama antara PSP, bank, dan partner (sekolah/client).
2. Selisih harus **ditemukan dan dijelaskan**, bukan hanya ditampilkan.
3. Fee VA dan cashback yang menjadi hak perusahaan atau sekolah harus **bisa ditarik hanya jika datanya sudah bersih**, dengan jejak yang bisa diaudit.

### 1.3 Hasil yang diharapkan

Rekonsiliasi harian berjalan otomatis; staf hanya menangani pengecualian; setiap koreksi punya alasan, bukti, dan persetujuan orang kedua; periode yang sudah ditutup tidak bisa diubah diam-diam.

---

## 2. Konsep inti

### 2.1 Tiga sisi data dan tiga ruas pencocokan (usulan)

| Sisi | Arti | Sumber data | Cara masuk |
|---|---|---|---|
| PSP | Catatan transaksi VA di sistem Winpay (apa yang PSP klaim sudah dibayar) | Sistem PSP sendiri | Otomatis |
| Bank | Mutasi atau settlement nyata di rekening bank (BRI, BNI, Mandiri, BCA, BSI) | Host-to-host bank | Otomatis, satu adapter per bank |
| Partner | Catatan sekolah atau client atas pembayaran yang mereka terima | File Excel atau CSV | Upload manual per tanggal |

| Ruas | Membandingkan | Pertanyaan yang dijawab |
|---|---|---|
| R1 | PSP lawan Bank | Apakah uang yang PSP klaim benar-benar masuk bank? |
| R2 | PSP lawan Partner | Apakah catatan sekolah sama dengan catatan PSP? |
| R3 | Saldo pooling | Apakah saldo = settlement masuk dikurangi disbursement dikurangi fee ditarik? |

**Catatan keputusan:** prototipe sekarang hanya punya dua sisi dan memberi label "Bank" pada kolom sisi PSP. Perlu dipastikan apakah rekonsiliasi yang dimaksud adalah R2 saja pada fase awal (lihat keputusan D-01).

### 2.2 Objek utama

| Objek | Fungsi | Sifat |
|---|---|---|
| Record sumber | Satu baris dari PSP, bank, atau partner, disimpan apa adanya | **Tidak boleh diubah** setelah masuk |
| Kelompok match | Pasangan atau gugus record yang dianggap sama (1 lawan 1, atau banyak lawan 1 untuk batch) | Dibuat sistem atau manual |
| Pengecualian | Record yang gagal dicocokkan, atau cocok dengan syarat | Punya siklus hidup dan penanggung jawab |
| Penyesuaian | Koreksi nominal atau status yang disetujui | Entri baru; tidak menimpa sumber |
| Rekon harian dan bulanan | Wadah hasil per tanggal dan per bulan | Bisa ditutup dan dikunci |
| Ledger fee | Pencatatan fee VA dan cashback per transaksi per sekolah | Hanya bertambah; saldo = jumlah entri |
| Penarikan | Permintaan tarik fee atau cashback | Punya status dan referensi unik |
| Peristiwa audit | Siapa, kapan, apa, sebelum, sesudah, alasan, bukti | Tidak bisa diubah |

### 2.3 Prinsip yang tidak boleh dilanggar

1. **Data sumber tidak pernah ditimpa.** Koreksi nominal adalah penyesuaian terpisah dengan referensi ke record asli. (Berbeda dari prototipe, yang menimpa nominal.)
2. **Setiap keputusan manual punya alasan, bukti, dan persetujuan orang kedua** (maker-checker).
3. **Selisih netto tidak boleh menyembunyikan pengecualian.** Contoh dari data prototipe 29 Des 2026: total PSP Rp 131.100.000 dan total partner Rp 133.750.000 berselisih -Rp 2.650.000. Angka itu adalah gabungan -Rp 4.500.000 (REF-2902) dan +Rp 1.850.000 (REF-2903). Status hari ditentukan oleh jumlah pengecualian terbuka, bukan hanya selisih netto.
4. **Periode yang ditutup dikunci.** Perubahan sesudahnya hanya lewat penyesuaian di periode berjalan, dengan rujukan ke periode lama.
5. **Fee hanya boleh ditarik dari transaksi yang sudah bersih** (kebijakan usulan; lihat D-07).
6. **Setiap proses bisa diulang tanpa efek ganda** (idempoten): upload ulang, jalankan ulang rekon, klik tarik dua kali.
7. **Uang disimpan sebagai bilangan bulat rupiah.** Tidak memakai pecahan desimal biner.

### 2.4 Siklus hidup status

**Per transaksi:**

`Belum diproses` → `Menunggu data` (jika salah satu sisi belum ada) → `Match` atau `Match toleransi` atau `Pengecualian terbuka` → `Investigasi` → `Menunggu approval` → `Selesai (match manual)` atau `Selesai (disesuaikan)` atau `Selesai (dihapuskan)` → `Terkunci` (saat periode ditutup).

Penolakan approver mengembalikan status ke `Investigasi`, dengan alasan penolakan tercatat.

**Per hari:** `Menunggu data partner` → `Diproses` → `Ada pengecualian` atau `Bersih` → `Ditutup`.
Hari disebut `Bersih` hanya jika **tidak ada pengecualian terbuka** dan selisih netto Rp 0.

**Per bulan:** `Belum diproses` (masih ada hari belum ditutup) → `Sudah diproses` (semua hari ditutup) → `Ditutup bulanan`. Ini menjadi dasar tab "Belum diproses / Sudah diproses" yang sudah ada di prototipe.

---

## 3. Aturan pencocokan (usulan)

### 3.1 Normalisasi sebelum mencocokkan

- Tanggal diseragamkan ke zona WIB; transaksi sesudah jam cut-off masuk ke hari berikutnya (D-04).
- Nomor VA dibersihkan: spasi, tanda hubung, nol di depan sesuai aturan tiap bank.
- Nominal dibaca sebagai bilangan bulat; "1.250.000" dan "1250000,00" harus menghasilkan nilai yang sama; teks yang bukan angka ditolak.
- Nama akun dibandingkan tanpa huruf besar kecil dan tanpa tanda baca; hanya dipakai sebagai petunjuk, **bukan kunci**.

### 3.2 Urutan tingkat pencocokan

| Tingkat | Kunci | Hasil bila cocok | Catatan |
|---|---|---|---|
| T1 | ID referensi + nominal + tanggal | `Match` otomatis | Paling pasti. Dipakai jika file partner memuat ID referensi PSP |
| T2 | Nomor VA + nominal + tanggal, jendela hari H sampai H+1 | `Match` otomatis | Dipakai jika ID referensi tidak ada atau tidak cocok |
| T3 | T1 atau T2 tetapi nominal beda dalam toleransi | `Match toleransi` | Hanya jika selisih persis sama dengan fee yang dikenal untuk channel itu |
| T4 | Banyak lawan satu: jumlah record PSP per VA per hari sama dengan satu baris bank atau satu baris partner | `Match batch` | Untuk settlement atau setoran gabungan |
| T5 | Tidak ada yang cocok | `Pengecualian` | Diklasifikasi menurut 3.3 |

Aturan tambahan:

- Satu record hanya boleh masuk **satu** kelompok match.
- Jika T1 dan T2 menghasilkan kandidat berbeda, sistem **tidak menebak**; keduanya masuk pengecualian "ambigu".
- Toleransi **bukan persentase umum**. Nilainya adalah daftar fee tetap per channel. Contoh fee di prototipe (belum diverifikasi ke kontrak bank): BRIVA Rp 2.500, BNI VA Rp 3.000, Mandiri Bill Rp 3.500, BCA VA Rp 3.800, BSI VA Rp 2.440. Dengan aturan ini, selisih Rp 950.000 pada REF-2802 (SDN Menteng 01 Pagi) **tidak** lolos toleransi, padahal catatan prototipe menyebutnya "potongan biaya admin". Jadi catatan itu harus dibuktikan, bukan diterima.
- Toleransi selalu menghasilkan tanda khusus agar terlihat di laporan, tidak disamakan dengan Match murni.

### 3.3 Kategori pengecualian

| Kode | Nama | Cara terdeteksi | Penyebab umum | Tindakan yang diharapkan | Perlu bukti |
|---|---|---|---|---|---|
| E1 | Hanya di PSP | Tidak ada pasangan di partner atau bank | Cut-off, partner belum input, transaksi gagal di sisi partner | Tunggu H+1, lalu investigasi | Ya, bila ditutup manual |
| E2 | Hanya di Partner | Tidak ada pasangan di PSP | Salah input partner, pembayaran di luar VA | Minta konfirmasi partner | Ya |
| E3 | Hanya di Bank | Mutasi masuk tanpa pasangan PSP | VA tak dikenal, salah transfer | Identifikasi pengirim, refund atau alokasi | Ya |
| E4 | Nominal beda | Kunci cocok, nominal tidak | Potongan bank, input salah, pembayaran sebagian | Koreksi lewat penyesuaian | Ya, wajib |
| E5 | Dobel | Dua record dengan kunci sama pada satu sisi | Notifikasi terkirim dua kali, bayar dua kali | Pilih satu, sisanya refund atau alokasi | Ya |
| E6 | Status beda | PSP sukses, partner gagal atau sebaliknya | Callback gagal | Sinkronkan status | Ya |
| E7 | Beda tanggal | Cocok bila jendela diperluas | Cut-off malam hari | Otomatis resolved bila H+1 cocok | Tidak, tercatat otomatis |
| E8 | VA atau sekolah tak terpetakan | VA tidak ada di master | Data master belum lengkap | Lengkapi master, jalankan ulang | Tidak |
| E9 | Batch parsial | T4 cocok sebagian | Sebagian setoran belum masuk | Tahan sisanya, tunggu | Ya, bila ditutup |
| E10 | Ambigu | Lebih dari satu kandidat | Nominal dan VA sama berulang | Pilih manual | Ya |

---

## 4. Aktor dan izin

| Aktor | Tugas |
|---|---|
| Operator Keuangan | Upload file partner, menjalankan rekon, menangani pengecualian, mengajukan koreksi dan penarikan |
| Approver | Menyetujui atau menolak koreksi, penarikan, penutupan periode. **Harus orang berbeda dari pengaju** |
| Auditor | Hanya melihat; menelusuri riwayat dan laporan |
| Admin Sistem | Mengelola user, role, master data, toleransi, jadwal |
| Sistem | Job otomatis: tarik data PSP dan bank, rekon terjadwal, pengingat |

| Aksi | Operator | Approver | Auditor | Admin Sistem |
|---|---|---|---|---|
| Lihat dashboard dan rekon | Ya | Ya | Ya | Ya |
| Upload file partner | Ya | Tidak | Tidak | Tidak |
| Jalankan rekon ulang | Ya | Ya | Tidak | Tidak |
| Ajukan match manual atau koreksi | Ya | Tidak | Tidak | Tidak |
| Setujui atau tolak koreksi | Tidak | Ya | Tidak | Tidak |
| Ajukan penarikan fee atau cashback | Ya | Tidak | Tidak | Tidak |
| Setujui penarikan | Tidak | Ya | Tidak | Tidak |
| Tutup atau buka kembali periode | Tidak | Ya | Tidak | Tidak |
| Ubah master data dan toleransi | Tidak | Tidak | Tidak | Ya |
| Lihat log audit | Ya (terbatas) | Ya | Ya | Ya |
| Kelola user dan role | Tidak | Tidak | Tidak | Ya |

Satu orang tidak boleh memegang dua peran yang saling mengawasi pada transaksi yang sama (pengaju dan penyetuju). Aturan ini ditegakkan sistem, bukan hanya prosedur.

---

## 5. Skenario detail

Format tiap skenario: **kondisi awal, aksi, hasil yang diharapkan, gerbang (hal yang harus ditolak sistem)**.
Contoh angka diambil dari data prototipe 29 Des 2026 dan hasil uji manual sesi ini.

### 5.1 Alur harian

| ID | Kondisi awal | Aksi | Hasil yang diharapkan | Gerbang |
|---|---|---|---|---|
| SC-01 | Data PSP 29 Des lengkap, file partner sudah diupload, semua transaksi cocok T1 | Sistem menjalankan rekon terjadwal | Semua baris `Match`, hari `Bersih`, selisih Rp 0, tanpa tindakan manusia | Hari tidak boleh `Bersih` bila ada pengecualian terbuka walau netto Rp 0 |
| SC-02 | Data PSP ada, file partner belum diupload | Rekon dijalankan | Hari berstatus `Menunggu data partner`, tombol upload menonjol, pengingat terkirim | Hari tidak boleh ditutup |
| SC-03 | File partner valid 1.238 baris | Operator upload di baris tanggal | Sistem menampilkan jumlah baris, jumlah error, total nominal file; rekon berjalan; audit mencatat nama file dan hash | Tidak boleh diproses bila total baris atau nominal tidak ditampilkan untuk dikonfirmasi |
| SC-04 | File berisi 3 baris nominal bertuliskan teks, 2 baris tanggal bukan 29 Des | Upload | Baris cacat ditolak dengan alasan per baris, baris baik tetap diproses, laporan error dapat diunduh | Tanggal di luar hari yang dipilih tidak boleh masuk diam-diam |
| SC-05 | File yang sama (hash sama) diupload dua kali untuk 29 Des | Upload kedua | Ditolak dengan pesan "sudah pernah diupload", kecuali dipilih "ganti versi" | Tidak boleh menggandakan data |
| SC-06 | File partner diperbarui dan diupload ulang untuk 29 Des | Pilih "ganti versi" dan beri alasan | Versi lama diarsipkan, rekon diulang, match manual lama dipertahankan bila kuncinya sama dan ditandai bila nominal sumber berubah | Rekon ulang pada hari yang sudah ditutup ditolak (lihat SC-20) |

### 5.2 Selisih dan pengecualian

| ID | Kondisi awal | Aksi | Hasil yang diharapkan | Gerbang |
|---|---|---|---|---|
| SC-07 | PSP Rp 12.050.000, partner Rp 12.047.560, channel BSI VA (fee Rp 2.440) | Rekon | `Match toleransi`, tanda "selisih = fee BSI", terlihat di laporan | Selisih yang tidak sama persis dengan fee channel menjadi E4 |
| SC-08 | REF-2802: PSP Rp 12.050.000, partner Rp 13.000.000, selisih Rp 950.000 | Rekon | E4 `Pengecualian terbuka`; tidak lolos toleransi | Tidak boleh ditutup tanpa penyesuaian disetujui |
| SC-09 | Transaksi malam 29 Des muncul di partner tanggal 30 Des | Rekon 30 Des | E7 diselesaikan otomatis, tercatat "pindah hari", rekon 29 Des diperbarui | Tidak ada perubahan pada hari yang sudah ditutup |
| SC-10 | REF-2903: PSP Rp 15.850.000, partner Rp 14.000.000 (selisih +Rp 1.850.000) dengan dugaan bayar dobel | Operator menyelidiki | Ditandai E5; operator memilih satu transaksi sah, sisanya diberi tujuan (refund atau alokasi) | Dobel tidak boleh di-"match" begitu saja |
| SC-11 | REF-2902: PSP Rp 20.500.000, partner Rp 25.000.000, dugaan batch ke-2 belum masuk | Rekon | E9 `Batch parsial`; sisa Rp 4.500.000 tampil sebagai kewajiban yang ditunggu | Sisa tidak boleh dihapus; harus cocok saat batch tiba atau diputuskan |
| SC-12 | Mutasi bank Rp 5.000.000 masuk ke VA tak dikenal | Rekon R1 | E3 dengan usulan: identifikasi pengirim | Dana tidak boleh dialokasikan ke sekolah tanpa persetujuan |
| SC-13 | Dua kandidat cocok untuk satu record | Rekon | E10 `Ambigu`, kedua kandidat ditampilkan berdampingan | Sistem tidak boleh memilih sendiri |

### 5.3 Penanganan manual dan persetujuan

| ID | Kondisi awal | Aksi | Hasil yang diharapkan | Gerbang |
|---|---|---|---|---|
| SC-14 | REF-2904: nominal sama Rp 27.800.000, status `Pending` karena belum settlement | Operator mengajukan match manual tanpa ubah nominal | Pembanding tampil, penyebab dipilih, keterangan diisi; status `Menunggu approval`; setelah disetujui menjadi `Selesai (match manual)` | Keterangan minimal 10 karakter; pernyataan verifikasi dicentang |
| SC-15 | REF-2902: sumber terbukti benar di sisi partner (Rp 25.000.000) | Operator mengajukan koreksi nominal ke Rp 25.000.000 dengan bukti mutasi | Dibuat **penyesuaian** +Rp 4.500.000 yang merujuk record asli; angka asli PSP tetap tersimpan; dampak ke total hari ditampilkan sebelum diajukan | Bukti wajib; sistem tidak mengizinkan menimpa record sumber |
| SC-16 | Pengaju dan approver adalah orang yang sama | Mencoba menyetujui | Ditolak: "Pengaju tidak boleh menjadi penyetuju" | Berlaku untuk koreksi, penarikan, dan penutupan periode |
| SC-17 | Approver menolak koreksi SC-15 | Isi alasan penolakan | Status kembali `Investigasi`; alasan tercatat; operator diberi tahu | Alasan penolakan wajib |
| SC-18 | Koreksi di atas ambang nominal tertentu | Pengajuan | Butuh approver tingkat lebih tinggi (D-06) | Persetujuan satu tingkat tidak cukup |
| SC-19 | Pengecualian terbuka lebih dari batas umur (misalnya 3 hari) | Job harian | Ditandai `Lewat SLA`, masuk daftar eskalasi, notifikasi ke approver | Tidak boleh hilang dari daftar sampai selesai |

### 5.4 Penutupan periode

| ID | Kondisi awal | Aksi | Hasil yang diharapkan | Gerbang |
|---|---|---|---|---|
| SC-20 | Hari 29 Des sudah `Bersih` | Approver menutup hari | Data hari terkunci, ringkasan beku, audit mencatat | Ditolak bila ada pengecualian terbuka atau data sisi belum lengkap |
| SC-21 | Setelah 29 Des ditutup, ditemukan kesalahan | Operator mengajukan koreksi | Koreksi dicatat di periode berjalan dengan rujukan ke 29 Des; angka 29 Des tidak berubah | Mengubah langsung hari tertutup ditolak |
| SC-22 | Kesalahan fatal sehingga hari harus dibuka | Approver mengajukan buka kembali | Butuh alasan dan persetujuan orang kedua; semua perubahan sesudahnya tercatat | Pembukaan tanpa alasan atau tanpa orang kedua ditolak |
| SC-23 | Semua hari di Desember ditutup | Approver menutup bulan | Bulan berstatus `Sudah diproses`; tab bulanan menampilkan di kelompok yang sesuai | Bulan tidak boleh ditutup bila satu hari belum ditutup |

### 5.5 Fee, cashback, dan penarikan

| ID | Kondisi awal | Aksi | Hasil yang diharapkan | Gerbang |
|---|---|---|---|---|
| SC-24 | Transaksi baru berstatus `Match` di sekolah X, channel BRIVA | Sistem mencatat fee | Entri ledger: fee perusahaan, fee sekolah, cashback, dihitung dengan **setting yang berlaku pada tanggal transaksi** | Transaksi `Pengecualian terbuka` tidak menambah saldo yang boleh ditarik |
| SC-25 | Setting fee sekolah X diubah tanggal 15 | Admin menyimpan | Transaksi sebelum tanggal 15 tetap memakai setting lama | Perubahan setting tidak boleh menghitung ulang transaksi lama |
| SC-26 | Delapan sekolah punya saldo fee tersedia, total Rp 37.737.500 (angka uji prototipe) | Operator mencentang semua dan klik Tarik Semua | Popup menampilkan jumlah per sekolah dan total; Lanjut ke overlay konfirmasi (rekening tujuan, catatan, password); diajukan ke approver | Pengajuan tanpa rekening tujuan atau tanpa password ditolak |
| SC-27 | Operator hanya mencentang dua sekolah, atau memakai tombol Tarik di satu baris | Ajukan | Hanya sekolah terpilih yang masuk penarikan; tombol berubah menjadi "Tarik Terpilih (n)" | Sekolah dengan saldo Rp 0 tidak bisa dipilih |
| SC-28 | Pencarian "bri" diaktifkan, lalu pilih semua | Centang header | Hanya baris yang terlihat yang terpilih | Baris tersembunyi oleh filter tidak boleh ikut terpilih |
| SC-29 | Penarikan disetujui | Sistem memproses | Saldo sekolah menjadi Rp 0 hanya setelah bank mengonfirmasi; nomor referensi dibuat | Saldo tidak boleh berkurang sebelum konfirmasi |
| SC-30 | Dua operator menarik sekolah yang sama hampir bersamaan | Kedua klik | Hanya satu yang berhasil; yang kedua melihat "sudah ditarik" | Tidak boleh tarik ganda |
| SC-31 | Bank menolak transfer penarikan | Notifikasi gagal | Status `Gagal`, saldo kembali, operator dapat mengulang | Penarikan gagal tidak boleh menghilangkan saldo |
| SC-32 | Sebagian sekolah dalam Tarik Semua punya pengecualian terbuka | Ajukan | Sekolah itu ditahan dan dijelaskan alasannya; sisanya diproses; hasil sebagian ditampilkan jelas | Tidak boleh gagal diam-diam |
| SC-33 | Ada permintaan "set cashback jadi Rp 0" | Ajukan | Diperlakukan sebagai **penghapusan hak (waive)**, bukan penarikan; butuh alasan dan persetujuan; saldo diganti entri pembalik | Tidak boleh mengubah angka tanpa entri pembalik |
| SC-34 | Penarikan sudah selesai | Rekon R3 | Mutasi bank keluar dicocokkan dengan penarikan; selisih menjadi pengecualian | Penarikan tanpa mutasi pasangan ditandai |

### 5.6 Akses dan audit

| ID | Kondisi awal | Aksi | Hasil yang diharapkan | Gerbang |
|---|---|---|---|---|
| SC-35 | User salah password lima kali | Login | Akun terkunci sementara, tercatat | Pesan tidak membocorkan apakah username ada |
| SC-36 | Sesi tidak aktif lebih dari batas | Klik apa pun | Diminta login ulang; isian yang belum disimpan tidak hilang tanpa peringatan | Aksi tidak boleh lolos tanpa sesi |
| SC-37 | Auditor menelusuri REF-2902 | Cari di menu Audit | Terlihat urutan: record masuk, hasil rekon, pengajuan, bukti, persetujuan, penyesuaian, dengan pelaku dan waktu server | Auditor tidak bisa mengubah apa pun |
| SC-38 | Operator membuka menu Admin | Akses | Ditolak di server, bukan hanya disembunyikan di layar | Pembatasan hanya di tampilan tidak dianggap sah |

---

## 6. Contoh jalan lengkap: satu hari dari awal sampai tutup

Data 29 Des 2026 (dari prototipe): lima transaksi; total PSP Rp 131.100.000; total partner Rp 133.750.000; selisih netto -Rp 2.650.000.

1. **08.00** Sistem menarik data PSP dan mutasi bank hari sebelumnya.
2. **09.30** Operator upload `partner_29des.xlsx`. Sistem menampilkan 5 baris, 0 error, total Rp 133.750.000. Operator mengonfirmasi.
3. Rekon otomatis berjalan: REF-2901 dan REF-2905 cocok T1; REF-2904 nominal sama tetapi settlement belum ada (`Pending`); REF-2902 menjadi E9 (selisih -Rp 4.500.000); REF-2903 menjadi E5 atau E4 (selisih +Rp 1.850.000).
4. Dashboard menunjukkan hari `Ada pengecualian`: 2 Match, 1 Pending, 2 pengecualian. Selisih netto -Rp 2.650.000 tidak dianggap tanda bersih.
5. Operator menyelidiki REF-2902: batch ke-2 tiba 30 Des. Status tetap terbuka, penyebab "belum masuk mutasi" dicatat.
6. Operator mengajukan match manual REF-2904 tanpa ubah nominal (settlement terkonfirmasi H+1), lengkap dengan bukti.
7. Approver membuka pengajuan, melihat pembanding dan bukti, menyetujui.
8. 30 Des: batch ke-2 Rp 4.500.000 masuk; sistem mencocokkan sisa REF-2902 secara otomatis (T4).
9. REF-2903 dipastikan dobel; satu transaksi sah, satu dialokasikan refund. Penyesuaian +Rp 1.850.000 diajukan dengan bukti.
10. Semua pengecualian selesai; hari 29 Des `Bersih`; approver menutup hari. Fee transaksi yang sudah `Match` masuk ke saldo yang boleh ditarik.

---

## 7. Tujuan, cerita pengguna

### 7.1 Tujuan (G)

| ID | Tujuan | Baseline | Target usulan | Cara ukur |
|---|---|---|---|---|
| G-01 | Mayoritas transaksi cocok otomatis | Belum diukur | Minimal 95 persen (belum disepakati) | Persen baris `Match` tanpa tindakan manusia per hari |
| G-02 | Setiap selisih terlihat dan berumur | Belum diukur | 100 persen pengecualian punya penanggung jawab dan umur | Laporan aging |
| G-03 | Tidak ada koreksi tanpa persetujuan kedua | Prototipe: tidak ditegakkan | 0 koreksi tanpa approver berbeda | Audit |
| G-04 | Data sumber tidak berubah | Prototipe: bisa ditimpa | 0 perubahan record sumber | Uji integritas hash |
| G-05 | Penarikan akurat dan tidak ganda | Belum ada | 0 penarikan ganda; 100 persen penarikan punya mutasi pasangan | Rekon R3 |
| G-06 | Penutupan periode tepat waktu | Belum diukur | Hari ditutup maksimal H+2 (belum disepakati) | Tanggal tutup dibanding tanggal transaksi |

### 7.2 Cerita pengguna (US)

| ID | Sebagai | Saya ingin | Agar | Tujuan |
|---|---|---|---|---|
| US-01 | Operator | Upload file partner per tanggal dan melihat hasil validasinya | Tahu data masuk benar sebelum rekon | G-01 |
| US-02 | Operator | Melihat daftar pengecualian berurutan menurut umur | Menangani yang paling lama dahulu | G-02 |
| US-03 | Operator | Membandingkan dua sisi berdampingan beserta dampak koreksi | Memutuskan dengan yakin | G-03 |
| US-04 | Approver | Melihat bukti dan dampak sebelum menyetujui | Tidak menyetujui buta | G-03 |
| US-05 | Auditor | Menelusuri satu transaksi dari awal sampai akhir | Memastikan kepatuhan | G-04 |
| US-06 | Operator | Menarik fee atau cashback per sekolah atau sekaligus | Menghemat waktu tanpa risiko salah | G-05 |
| US-07 | Approver | Menutup hari dan bulan dengan syarat yang jelas | Mengunci angka resmi | G-06 |
| US-08 | Admin Sistem | Mengatur toleransi, jadwal, dan role | Aturan berubah tanpa mengubah kode | G-01 |
| US-09 | Manajer keuangan | Satu layar yang menunjukkan kondisi dan selisih saldo pooling | Memantau tanpa membuka detail | G-02 |

---

## 8. Kebutuhan

Prioritas: **M** = wajib untuk rilis pertama, **S** = sebaiknya ada. Semua bukti uji di kolom terakhir adalah **usulan dan belum dijalankan**.

| ID | Pri | Kebutuhan | AC | Bukti uji |
|---|---|---|---|---|
| FR-ING-01 | M | Sistem menerima file partner Excel atau CSV per tanggal dengan template tetap | AC-ING-01 | TC-ING-01 usulan |
| FR-ING-02 | M | Validasi per baris (kolom wajib, nominal angka, tanggal sesuai hari terpilih) dan laporan error | AC-ING-02 | TC-ING-02 usulan |
| FR-ING-03 | M | Deteksi file ganda dengan hash; penggantian versi butuh alasan dan menyimpan versi lama | AC-ING-03 | TC-ING-03 usulan |
| FR-ING-04 | M | Sebelum diproses, tampilkan jumlah baris, error, dan total nominal untuk dikonfirmasi | AC-ING-04 | TC-ING-04 usulan |
| FR-ING-05 | M | Data PSP masuk otomatis dan tidak dapat diubah | AC-ING-05 | TC-ING-05 usulan |
| FR-ING-06 | S | Data mutasi bank masuk otomatis lewat adapter per bank | AC-ING-06 | TC-ING-06 usulan |
| FR-MAT-01 | M | Pencocokan bertingkat T1 sampai T5 sesuai bagian 3 | AC-MAT-01 | TC-MAT-01 usulan |
| FR-MAT-02 | M | Toleransi hanya berupa daftar fee tetap per channel yang dikonfigurasi | AC-MAT-02 | TC-MAT-02 usulan |
| FR-MAT-03 | M | Kandidat ambigu tidak dipilih otomatis | AC-MAT-03 | TC-MAT-03 usulan |
| FR-MAT-04 | M | Satu record hanya masuk satu kelompok match | AC-MAT-04 | TC-MAT-04 usulan |
| FR-MAT-05 | M | Rekon dapat diulang tanpa efek ganda dan mempertahankan keputusan manual yang masih sah | AC-MAT-05 | TC-MAT-05 usulan |
| FR-MAT-06 | S | Pencocokan batch banyak lawan satu | AC-MAT-06 | TC-MAT-06 usulan |
| FR-EXC-01 | M | Pengecualian diklasifikasi E1 sampai E10 | AC-EXC-01 | TC-EXC-01 usulan |
| FR-EXC-02 | M | Siklus status pengecualian dan penanggung jawab tercatat | AC-EXC-02 | TC-EXC-02 usulan |
| FR-EXC-03 | M | Status hari ditentukan oleh pengecualian terbuka, bukan hanya selisih netto | AC-EXC-03 | TC-EXC-03 usulan |
| FR-EXC-04 | S | Umur pengecualian, tanda lewat SLA, dan eskalasi | AC-EXC-04 | TC-EXC-04 usulan |
| FR-ADJ-01 | M | Koreksi nominal dibuat sebagai penyesuaian yang merujuk record sumber; sumber tidak ditimpa | AC-ADJ-01 | TC-ADJ-01 usulan |
| FR-ADJ-02 | M | Pengajuan wajib memuat pembanding, penyebab, keterangan, dan bukti bila nominal berubah | AC-ADJ-02 | TC-ADJ-02 usulan |
| FR-ADJ-03 | M | Persetujuan oleh orang berbeda dari pengaju | AC-ADJ-03 | TC-ADJ-03 usulan |
| FR-ADJ-04 | M | Dampak ke total hari ditampilkan sebelum pengajuan | AC-ADJ-04 | TC-ADJ-04 usulan |
| FR-ADJ-05 | S | Ambang nominal menentukan tingkat approver | AC-ADJ-05 | TC-ADJ-05 usulan |
| FR-CLS-01 | M | Hari hanya dapat ditutup jika tanpa pengecualian terbuka dan semua sisi data lengkap | AC-CLS-01 | TC-CLS-01 usulan |
| FR-CLS-02 | M | Hari tertutup terkunci; koreksi lewat penyesuaian di periode berjalan | AC-CLS-02 | TC-CLS-02 usulan |
| FR-CLS-03 | M | Buka kembali butuh alasan dan persetujuan orang kedua | AC-CLS-03 | TC-CLS-03 usulan |
| FR-CLS-04 | M | Bulan hanya dapat ditutup jika semua hari ditutup; status bulan menggerakkan tab belum atau sudah diproses | AC-CLS-04 | TC-CLS-04 usulan |
| FR-FEE-01 | M | Ledger fee dan cashback per transaksi dicatat dengan setting yang berlaku saat transaksi | AC-FEE-01 | TC-FEE-01 usulan |
| FR-FEE-02 | M | Hanya transaksi bersih yang menambah saldo yang boleh ditarik | AC-FEE-02 | TC-FEE-02 usulan |
| FR-FEE-03 | S | Perubahan setting fee berlaku ke depan dengan tanggal efektif | AC-FEE-03 | TC-FEE-03 usulan |
| FR-WD-01 | M | Tarik Semua, Tarik Terpilih, dan Tarik per sekolah dengan popup jumlah lalu overlay konfirmasi | AC-WD-01 | TC-WD-01 usulan |
| FR-WD-02 | M | Pilih semua hanya mencakup baris yang terlihat menurut filter dan pencarian | AC-WD-02 | TC-WD-02 usulan |
| FR-WD-03 | M | Penarikan butuh persetujuan orang kedua dan konfirmasi password | AC-WD-03 | TC-WD-03 usulan |
| FR-WD-04 | M | Penarikan idempoten dan aman dari klik ganda atau dua pengguna | AC-WD-04 | TC-WD-04 usulan |
| FR-WD-05 | M | Saldo berkurang hanya setelah konfirmasi bank; penarikan gagal mengembalikan saldo | AC-WD-05 | TC-WD-05 usulan |
| FR-WD-06 | M | Hasil sebagian dijelaskan, sekolah yang ditahan disebut beserta alasan | AC-WD-06 | TC-WD-06 usulan |
| FR-WD-07 | S | Penghapusan hak (waive) cashback dengan alasan, persetujuan, dan entri pembalik | AC-WD-07 | TC-WD-07 usulan |
| FR-WD-08 | S | Rekon penarikan dengan mutasi bank keluar | AC-WD-08 | TC-WD-08 usulan |
| FR-AUD-01 | M | Log audit dibuat di server, tidak dapat diubah, memuat pelaku, waktu server, sebelum, sesudah, alasan, bukti | AC-AUD-01 | TC-AUD-01 usulan |
| FR-AUD-02 | M | Penelusuran per transaksi, per sekolah, per pengguna, dan per kategori | AC-AUD-02 | TC-AUD-02 usulan |
| FR-SEC-01 | M | Autentikasi di server dengan password ter-hash dan penguncian setelah percobaan gagal | AC-SEC-01 | TC-SEC-01 usulan |
| FR-SEC-02 | M | Izin per peran ditegakkan di server sesuai matriks bagian 4 | AC-SEC-02 | TC-SEC-02 usulan |
| FR-SEC-03 | S | Autentikasi dua faktor untuk approver | AC-SEC-03 | TC-SEC-03 usulan |
| FR-RPT-01 | M | Laporan rekon harian dan bulanan, daftar pengecualian, dan aging dapat diekspor | AC-RPT-01 | TC-RPT-01 usulan |
| FR-RPT-02 | S | Berita acara rekonsiliasi dalam PDF | AC-RPT-02 | TC-RPT-02 usulan |
| FR-MST-01 | M | Master sekolah, VA, kode biller, channel, dan fee dengan tanggal efektif | AC-MST-01 | TC-MST-01 usulan |
| FR-POL-01 | S | Rekon saldo pooling (R3) dengan selisih terhadap pooling utama | AC-POL-01 | TC-POL-01 usulan |

### 8.1 Kriteria penerimaan (AC)

| AC | Given / When / Then |
|---|---|
| AC-ING-01 | Given template benar, When operator memilih tanggal dan mengunggah, Then file diterima dan terikat pada tanggal itu |
| AC-ING-02 | Given file berisi baris cacat, When diproses, Then baris cacat ditolak dengan alasan, baris baik tetap diproses |
| AC-ING-03 | Given file dengan hash sama, When diunggah lagi, Then ditolak kecuali dipilih ganti versi dengan alasan |
| AC-ING-04 | Given file lolos validasi, When operator belum mengonfirmasi, Then rekon belum berjalan |
| AC-ING-05 | Given record PSP tersimpan, When ada upaya ubah, Then ditolak dan tercatat |
| AC-ING-06 | Given mutasi bank tersedia, When job berjalan, Then record masuk dengan identitas bank dan hash |
| AC-MAT-01 | Given kunci T1 cocok, When rekon, Then hasil Match otomatis; bila tidak, turun ke tingkat berikutnya |
| AC-MAT-02 | Given selisih sama persis dengan fee channel, When rekon, Then Match toleransi bertanda; selisih lain menjadi E4 |
| AC-MAT-03 | Given dua kandidat, When rekon, Then E10 dan tidak ada pilihan otomatis |
| AC-MAT-04 | Given record sudah di kelompok, When tingkat lain mencoba memakainya, Then ditolak |
| AC-MAT-05 | Given rekon dijalankan dua kali pada data sama, When dibandingkan, Then hasil identik dan keputusan manual sah dipertahankan |
| AC-MAT-06 | Given tiga record PSP sama jumlahnya dengan satu baris bank, When rekon, Then Match batch |
| AC-EXC-01 | Given record tanpa pasangan, When rekon, Then diberi kode E1 sampai E10 yang tepat |
| AC-EXC-02 | Given pengecualian baru, When dibuka, Then berstatus Open dan dapat ditetapkan penanggung jawab |
| AC-EXC-03 | Given selisih netto Rp 0 tetapi ada pengecualian terbuka, When status hari dihitung, Then bukan Bersih |
| AC-EXC-04 | Given umur melewati batas, When job harian, Then ditandai Lewat SLA dan notifikasi terkirim |
| AC-ADJ-01 | Given koreksi disetujui, When disimpan, Then ada entri penyesuaian dan nominal sumber tidak berubah |
| AC-ADJ-02 | Given nominal berubah, When diajukan tanpa bukti atau penyebab, Then ditolak |
| AC-ADJ-03 | Given pengaju dan penyetuju sama, When menyetujui, Then ditolak |
| AC-ADJ-04 | Given pilihan nominal akhir, When pengaju memilih, Then dampak ke total dan selisih hari tampil sebelum kirim |
| AC-ADJ-05 | Given nominal melewati ambang, When diajukan, Then butuh approver tingkat berikutnya |
| AC-CLS-01 | Given ada pengecualian terbuka, When approver menutup hari, Then ditolak dengan daftar penyebab |
| AC-CLS-02 | Given hari ditutup, When ada upaya ubah, Then ditolak; koreksi hanya sebagai penyesuaian periode berjalan |
| AC-CLS-03 | Given permintaan buka kembali, When tanpa alasan atau tanpa orang kedua, Then ditolak |
| AC-CLS-04 | Given semua hari ditutup, When bulan ditutup, Then bulan masuk kelompok Sudah diproses |
| AC-FEE-01 | Given setting berubah tanggal 15, When transaksi tanggal 10 dihitung, Then memakai setting lama |
| AC-FEE-02 | Given transaksi berstatus pengecualian, When saldo dihitung, Then tidak termasuk saldo tarik |
| AC-FEE-03 | Given setting baru dengan tanggal efektif, When transaksi sebelum tanggal itu dihitung, Then tidak berubah |
| AC-WD-01 | Given beberapa sekolah tercentang, When Tarik diklik, Then popup menampilkan jumlah per sekolah dan total, lalu Lanjut membuka overlay konfirmasi |
| AC-WD-02 | Given pencarian aktif, When centang header, Then hanya baris terlihat yang terpilih |
| AC-WD-03 | Given pengajuan penarikan, When password salah atau approver sama dengan pengaju, Then ditolak |
| AC-WD-04 | Given dua klik atau dua pengguna, When diproses, Then hanya satu penarikan terjadi |
| AC-WD-05 | Given bank menolak, When status gagal, Then saldo kembali dan dapat diulang |
| AC-WD-06 | Given sebagian sekolah ditahan, When diproses, Then ringkasan menyebut yang berhasil dan yang ditahan beserta alasan |
| AC-WD-07 | Given permintaan waive, When disetujui, Then ada entri pembalik dan alasan tercatat |
| AC-WD-08 | Given penarikan selesai, When mutasi keluar dicocokkan, Then selisih menjadi pengecualian |
| AC-AUD-01 | Given peristiwa terjadi, When log ditulis, Then memuat semua bidang wajib dan tidak bisa diubah dari aplikasi |
| AC-AUD-02 | Given kata kunci atau filter, When dicari, Then hasil sesuai dan dapat diekspor |
| AC-SEC-01 | Given lima kali gagal, When mencoba lagi, Then akun terkunci sementara dan tercatat |
| AC-SEC-02 | Given peran tanpa izin, When memanggil fungsi langsung, Then server menolak |
| AC-SEC-03 | Given approver, When login, Then diminta faktor kedua |
| AC-RPT-01 | Given periode dipilih, When ekspor, Then angka sama dengan layar |
| AC-RPT-02 | Given hari ditutup, When membuat berita acara, Then PDF memuat total, pengecualian, dan penyesuaian |
| AC-MST-01 | Given master berubah, When transaksi lama dihitung ulang, Then memakai master pada tanggal transaksi |
| AC-POL-01 | Given settlement, disbursement, fee ditarik, When saldo dihitung, Then selisih terhadap pooling utama ditampilkan |

---

## 9. Kebutuhan non-fungsional

| ID | Kebutuhan | Ukuran |
|---|---|---|
| NFR-01 | Ketepatan uang | Bilangan bulat rupiah; tidak ada pembulatan diam-diam |
| NFR-02 | Integritas | Record sumber disimpan dengan hash; perubahan terdeteksi |
| NFR-03 | Keamanan | Password ter-hash, sesi berbatas waktu, izin ditegakkan di server, data pribadi (nama dan kontak PIC, rekening) dibatasi akses |
| NFR-04 | Kinerja | Target usulan: memproses satu hari data dalam hitungan menit pada volume bulanan sekitar 28.000 transaksi (angka dari data demo prototipe, volume nyata belum diverifikasi) |
| NFR-05 | Skalabilitas tampilan | Tabel memakai halaman; tidak memuat seluruh baris sekaligus |
| NFR-06 | Ketersediaan dan pemulihan | Cadangan harian dan uji pemulihan; target waktu pemulihan perlu disepakati |
| NFR-07 | Retensi | Disimpan sesuai kebijakan perusahaan dan peraturan keuangan yang berlaku (perlu konfirmasi kepatuhan) |
| NFR-08 | Zona waktu | Seluruh waktu dicatat UTC dan ditampilkan WIB; cut-off memakai WIB |
| NFR-09 | Kemudahan audit | Setiap angka di layar dapat ditelusuri ke record sumber |
| NFR-10 | Penggunaan | Layar utama terbaca dalam sekali lihat: status hari, jumlah pengecualian, selisih |

---

## 10. Data dan integrasi

### 10.1 Kamus data ringkas (usulan)

| Entitas | Bidang utama |
|---|---|
| Record sumber | id, sisi (PSP, Bank, Partner), tanggal transaksi, tanggal diterima, id referensi, nomor VA, nama akun, nominal, channel, status asli, id file, nomor baris, hash |
| Kelompok match | id, tingkat (T1 sampai T4), daftar record, nominal total tiap sisi, tanda toleransi, dibuat oleh (sistem atau pengguna), versi rekon |
| Pengecualian | id, kode E1 sampai E10, record terkait, status, penanggung jawab, tanggal dibuka, umur |
| Penyesuaian | id, record sumber yang dirujuk, nominal sebelum dan sesudah tiap sisi, penyebab, keterangan, bukti, pengaju, penyetuju, status |
| File partner | id, tanggal rekon, nama, hash, versi, jumlah baris, jumlah error, total nominal, pengunggah |
| Ledger fee | id, transaksi, sekolah, jenis (fee perusahaan, fee sekolah, cashback), nominal, setting yang dipakai, status eligibilitas |
| Penarikan | id, referensi, jenis, sekolah, nominal, rekening tujuan, status, pengaju, penyetuju, hasil bank |
| Peristiwa audit | id, waktu server, pelaku, kategori, aksi, objek, sebelum, sesudah, alasan, bukti |

### 10.2 Template file partner (usulan, perlu dicocokkan dengan partner nyata)

Kolom wajib: tanggal transaksi, ID referensi partner, nomor VA, nama akun, nominal, status. Kolom opsional: channel, keterangan. Satu file mewakili satu tanggal.

### 10.3 Integrasi (belum diverifikasi)

Format mutasi tiap bank (BRI, BNI, Mandiri, BCA, BSI) berbeda. Rancangan: satu adapter per bank yang mengubah data ke bentuk record sumber yang seragam. Spesifikasi nyata dari tiap bank belum tersedia.

### 10.4 Migrasi

Data prototipe adalah data contoh; tidak dimigrasikan. Data historis nyata, bila diperlukan, dimuat sebagai record sumber dengan penanda "impor awal".

---

## 11. Perbedaan prototipe dan konsep

| Hal | Prototipe (observed) | Konsep |
|---|---|---|
| Status Match | Ditulis tangan di data | Hasil perhitungan mesin pencocokan |
| Upload partner | Hanya notifikasi | File dibaca, divalidasi, dikonfirmasi, di-hash |
| Match manual | Menimpa nominal dan status langsung | Penyesuaian terpisah, perlu approver berbeda |
| Penutupan hari | Tidak ada | Ada, mengunci data |
| Status hari | Dari jumlah status transaksi | Dari pengecualian terbuka dan kelengkapan data |
| Penarikan | Saldo menjadi Rp 0 saat konfirmasi di browser | Menunggu persetujuan dan konfirmasi bank |
| Cek eligibilitas penarikan | Tidak ada | Hanya transaksi bersih |
| Audit | Array di browser, hilang saat reload | Log server tidak dapat diubah |
| Login | Pengecekan di JavaScript | Autentikasi dan izin di server |
| Sumber angka | Dashboard, fee, rekon berdiri sendiri | Satu sumber data |

Hal yang **sudah sejalan** dan layak dipertahankan: alur ringkasan, harian, detail; tab belum atau sudah diproses; pembanding berdampingan dengan ringkasan dampak; kewajiban bukti dan keterangan; popup jumlah lalu overlay konfirmasi pada penarikan; pilih semua dengan pencarian; menu Audit dengan filter kategori.

---

## 12. Tahapan rilis

| Fase | Isi | Gerbang selesai |
|---|---|---|
| 0. Keputusan | Jawab keputusan terbuka D-01 sampai D-09; kumpulkan contoh file partner, mutasi bank, dan data PSP nyata (anonim) | Contoh data dan keputusan tertulis |
| 1. MVP ruas R2 | Ingestion partner dan PSP, pencocokan T1 sampai T3, daftar pengecualian, penyesuaian dengan approver, audit server, login dan peran, tutup harian | Semua kebutuhan M kelompok ING, MAT, EXC, ADJ, CLS, AUD, SEC lolos uji |
| 2. Fee dan penarikan | Ledger fee, eligibilitas, penarikan dengan persetujuan, hasil sebagian, rekon penarikan | Kelompok FEE dan WD lolos uji |
| 3. Ruas bank dan pooling | Adapter bank, R1, batch T4, R3 | Selisih pooling terhitung dari data nyata |
| 4. Pelaporan dan tutup bulan | Tutup bulan, berita acara PDF, notifikasi, aging | Kelompok RPT lolos uji |

Setiap fase diakhiri uji dengan data contoh nyata, bukan data karangan. Bukti uji belum ada; dokumen ini tidak menyatakan fase mana pun sudah selesai.

---

## 13. Risiko dan asumsi

| ID | Risiko atau asumsi | Dampak | Penanganan |
|---|---|---|---|
| R-01 | File partner tidak memuat ID referensi PSP | Hanya T2 yang mungkin, lebih banyak ambigu | Minta partner menambah kolom, atau pakai VA + nominal + tanggal |
| R-02 | Format mutasi tiap bank berbeda dan berubah | Adapter rawan rusak | Satu adapter per bank, uji dengan contoh nyata |
| R-03 | Kontrak fee berbeda dari angka prototipe | Toleransi salah | Konfirmasi fee ke kontrak sebelum mengisi toleransi |
| R-04 | Operator dan approver terlalu sedikit | Maker-checker macet | Tentukan cadangan approver dan SLA |
| R-05 | Penarikan nyata melibatkan transfer bank | Risiko dana keluar salah | Mulai dengan pencatatan dan persetujuan; transfer otomatis menyusul |
| R-06 | Data pribadi sekolah dan rekening tersimpan | Risiko kebocoran | Pembatasan akses, enkripsi, log akses |
| R-07 | Aturan bisnis fee dan cashback masih ambigu (siapa pemilik, kapan dibayar) | Ledger salah | Putuskan D-08 sebelum Fase 2 |

---

## 14. Keputusan terbuka

Bagian ini harus dijawab pemilik produk. "Usulan awal" adalah saran, bukan keputusan.

| ID | Pertanyaan | Usulan awal | Pemilik keputusan |
|---|---|---|---|
| D-01 | Rekonsiliasi awal mencakup ruas mana: R2 saja, atau R1 dan R2 sekaligus? | R2 dahulu, R1 di Fase 3 | Belum ditetapkan |
| D-02 | Kolom apa yang pasti ada di file partner, khususnya ID referensi? | Wajibkan ID referensi | Belum ditetapkan |
| D-03 | Daftar fee tetap per channel untuk toleransi | Ikuti kontrak bank | Belum ditetapkan |
| D-04 | Jam cut-off harian | 23.59 WIB, jendela sampai H+1 | Belum ditetapkan |
| D-05 | Batas umur pengecualian (SLA) | 3 hari kerja | Belum ditetapkan |
| D-06 | Ambang nominal untuk approver tingkat lebih tinggi | Perlu angka dari keuangan | Belum ditetapkan |
| D-07 | Apakah fee boleh ditarik dari transaksi yang masih pengecualian? | Tidak boleh | Belum ditetapkan |
| D-08 | Arti fee perusahaan, fee sekolah, dan cashback: siapa pemilik dan kapan dibayar? | Dijelaskan oleh keuangan sebelum Fase 2 | Belum ditetapkan |
| D-09 | Apakah penarikan benar-benar mentransfer dana lewat bank, atau hanya pencatatan internal? | Pencatatan dan persetujuan dahulu | Belum ditetapkan |
| D-10 | Apa arti "set menjadi 0": penarikan, atau penghapusan hak? | Penghapusan hak dengan persetujuan | Belum ditetapkan |
| D-11 | Kebijakan retensi data | Mengikuti kebijakan perusahaan | Belum ditetapkan |
| D-12 | Volume maksimum per hari dan per file | Perlu angka nyata | Belum ditetapkan |

---

## 15. Keterlacakan

| Tujuan | Cerita | Kebutuhan | Skenario |
|---|---|---|---|
| G-01 | US-01, US-08 | FR-ING-01 sampai FR-ING-05, FR-MAT-01 sampai FR-MAT-05 | SC-01 sampai SC-07, SC-09 |
| G-02 | US-02, US-09 | FR-EXC-01 sampai FR-EXC-04, FR-POL-01 | SC-08, SC-10 sampai SC-13, SC-19 |
| G-03 | US-03, US-04 | FR-ADJ-01 sampai FR-ADJ-05, FR-SEC-02 | SC-14 sampai SC-18 |
| G-04 | US-05 | FR-ING-05, FR-AUD-01, FR-AUD-02, NFR-02 | SC-15, SC-37 |
| G-05 | US-06 | FR-FEE-01 sampai FR-FEE-03, FR-WD-01 sampai FR-WD-08 | SC-24 sampai SC-34 |
| G-06 | US-07 | FR-CLS-01 sampai FR-CLS-04, FR-RPT-01, FR-RPT-02 | SC-20 sampai SC-23 |

---

## 16. Persetujuan

| Peran | Nama | Status |
|---|---|---|
| Pemilik produk | Belum ditetapkan | Belum disetujui |
| Keuangan (approver utama) | Belum ditetapkan | Belum disetujui |
| Teknologi | Belum ditetapkan | Belum disetujui |
| Kepatuhan atau audit internal | Belum ditetapkan | Belum disetujui |

Dokumen ini penilaian internal atas prototipe, bukan audit independen, dan tidak menyatakan sistem produksi sudah ada.
