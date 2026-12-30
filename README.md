# Winpay Rekonsiliasi — EduPay VA

Dashboard rekonsiliasi keuangan sekolah berbasis Virtual Account (VA). Static web app — tanpa build step, tanpa backend.

**Live:** https://productleadertki.github.io/winpay_rekonsiliasi/

## Menjalankan lokal

```bash
python -m http.server 8080
# lalu buka http://localhost:8080/index.html
```

Atau buka `index.html` langsung di browser.

## Struktur

| File | Isi |
|---|---|
| `index.html` | Semua markup: 6 tab utama + 3 sub-tab rekonsiliasi + 5 modal |
| `style.css` | Design system *Minimalist Enterprise Finance* (CSS custom properties, tanpa framework) |
| `app.js` | Data demo, rendering tabel, filter, drill-down, chart, toast, modal |

Dependensi eksternal via CDN: **Lucide** (icon) dan **Chart.js**.

## Menu

| Menu | Isi |
|---|---|
| **Dashboard** | Metric strip 5 KPI, panel selisih pooling utama, distribusi fee VA per channel (bar), Top 5 transaksi, Top 5 tidak match |
| **Data Sekolah** | Master 142 sekolah: kode biller, prefix VA, channel, rekening induk. View + pengaturan lengkap (fee per channel, disbursement, potongan) |
| **Data Transaksi** | Ledger 10 kolom dengan filter tanggal, nama sekolah, jenis, status |
| **Rekonsiliasi** | 3 sub-tab: **Rekonsiliasi** (batch bulan → harian → detail transaksi), **Pendataan**, **Fee Disbursement** |
| **Data Fee VA** | Struktur fee Winpay Payment → Virtual Account per channel bank |
| **Data Master** | Riwayat update master data dari proses rekonsiliasi partner (Excel/CSV) |

### Alur Rekonsiliasi

```
Ringkasan Bulanan (batch)
  └─ klik bulan → Rekonsiliasi Harian
        └─ klik tanggal → Detail Transaksi (13 kolom)
              ├─ Match      → View (read-only)
              ├─ Tidak Match → Match Manual → modal perbandingan + approval
              └─ Pending    → menunggu settlement
```

Data PSP bersifat **otomatis via host-to-host**, data partner/client bersifat **manual via upload Excel/CSV**.

## Catatan

Ini demo front-end dengan data dummy di `app.js`. Tidak ada persistensi — refresh mengembalikan data ke kondisi awal.
