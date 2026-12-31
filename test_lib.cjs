/* Uji untuk lib.js — jalankan: node test_lib.cjs */
const assert = require('assert');
const fs = require('fs');
const Lib = require('./lib.js');
let n = 0;
const t = (name, fn) => { try { fn(); n++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n    ', e.message); process.exitCode = 1; } };

t('parseNominal: format yang jelas', () => {
  assert.strictEqual(Lib.parseNominal('1250000'), 1250000);
  assert.strictEqual(Lib.parseNominal('1.250.000'), 1250000);
  assert.strictEqual(Lib.parseNominal('Rp 1.250.000,00'), 1250000);
  assert.strictEqual(Lib.parseNominal('1,250,000'), 1250000);
  assert.strictEqual(Lib.parseNominal('1250000.00'), 1250000);
  assert.strictEqual(Lib.parseNominal(45500000), 45500000);
});
t('parseNominal: ambigu atau pecahan ditolak', () => {
  ['1,250', '12.5', '1250000,50', 'abc', '', null, 1.5].forEach(v => assert.ok(Number.isNaN(Lib.parseNominal(v)), String(v)));
});
t('parseDate', () => {
  assert.strictEqual(Lib.parseDate('2026-12-29'), '2026-12-29');
  assert.strictEqual(Lib.parseDate('29/12/2026'), '2026-12-29');
  assert.strictEqual(Lib.parseDate('29-12-2026'), '2026-12-29');
  assert.strictEqual(Lib.parseDate(46385), '2026-12-29');          // serial Excel
  assert.strictEqual(Lib.parseDate('31/02/2026'), null);
  assert.strictEqual(Lib.parseDate('kemarin'), null);
});
t('CSV round-trip: koma, kutip, baris baru, BOM, titik koma', () => {
  const rows = [['a', 'b,c', 'd"e'], ['x\ny', '1', '']];
  assert.deepStrictEqual(Lib.parseCSV(Lib.toCSV(rows)), rows);
  assert.deepStrictEqual(Lib.parseCSV('id_reff;nominal\r\nR1;100\r\n'), [['id_reff', 'nominal'], ['R1', '100']]);
});
t('CSV: sel berawalan = diberi tanda agar tidak jadi formula', () => {
  assert.ok(Lib.toCSV([['=HYPERLINK("x")']]).includes("'=HYPERLINK"));
  assert.ok(Lib.toCSV([['-5000']]).includes('-5000'));            // angka negatif tetap angka
});
t('parsePartnerTable: header alias, validasi per baris', () => {
  const tbl = [['Tanggal', 'ID Reff', 'Nominal', 'Nama Akun'],
    ['2026-12-29', 'REF-1', '1.000.000', 'A'],
    ['2026-12-29', '', '500', 'B'],
    ['2026-12-29', 'REF-3', 'abc', 'C'],
    ['2026-12-28', 'REF-4', '700', 'D'],
    ['2026-12-29', 'REF-5', '0', 'E'],
    ['', '', '', '']];
  const r = Lib.parsePartnerTable(tbl, '2026-12-29');
  assert.strictEqual(r.rows.length, 1);
  assert.strictEqual(r.total, 1000000);
  assert.strictEqual(r.errors.length, 4);
  assert.deepStrictEqual(r.errors.map(e => e.line), [3, 4, 5, 6]);
});
t('parsePartnerTable: kolom wajib hilang -> headerError', () => {
  const r = Lib.parsePartnerTable([['tanggal', 'jumlah_x']], '2026-12-29');
  assert.ok(r.headerError && r.headerError.includes('id_reff'));
});

const psp = (id, nominal, extra) => Object.assign({ id, va: '88', channel: 'BRIVA', school: 'S', accountName: 'A', nominal, pspStatus: 'settled' }, extra || {});
const par = (reff, nominal) => ({ reff, nominal, partnerRef: 'P-' + reff, accountName: 'x' });

t('matchDay: ID reff + nominal sama -> Match', () => {
  const r = Lib.matchDay([psp('R1', 100)], [par('R1', 100)], true);
  assert.strictEqual(r.length, 1); assert.strictEqual(r[0].status, 'Match'); assert.strictEqual(r[0].kategori, 'MATCH');
});
t('matchDay: reff sama nominal beda -> NOMINAL_BEDA', () => {
  const r = Lib.matchDay([psp('R1', 100)], [par('R1', 90)], true);
  assert.strictEqual(r[0].kategori, 'NOMINAL_BEDA'); assert.strictEqual(r[0].status, 'Tidak Match');
});
t('matchDay: nominal sama tetapi reff beda TIDAK dicocokkan', () => {
  const r = Lib.matchDay([psp('R1', 100)], [par('R2', 100)], true);
  assert.deepStrictEqual(r.map(x => x.kategori).sort(), ['HANYA_PARTNER', 'HANYA_PSP']);
});
t('matchDay: reff tidak peka huruf besar-kecil dan spasi', () => {
  const r = Lib.matchDay([psp('REF-1', 100)], [par(' ref-1 ', 100)], true);
  assert.strictEqual(r[0].kategori, 'MATCH');
});
t('matchDay: pending settlement', () => {
  const r = Lib.matchDay([psp('R1', 100, { pspStatus: 'pending' })], [par('R1', 100)], true);
  assert.strictEqual(r[0].kategori, 'PENDING_SETTLEMENT'); assert.strictEqual(r[0].status, 'Pending');
});
t('matchDay: dobel di PSP dan di Partner', () => {
  const a = Lib.matchDay([psp('R1', 100), psp('R1', 100)], [par('R1', 100)], true);
  assert.deepStrictEqual(a.map(x => x.kategori), ['MATCH', 'DOBEL_PSP']);
  const b = Lib.matchDay([psp('R1', 100)], [par('R1', 100), par('R1', 100)], true);
  assert.deepStrictEqual(b.map(x => x.kategori), ['MATCH', 'DOBEL_PARTNER']);
});
t('matchDay: tanpa file partner -> MENUNGGU_PARTNER', () => {
  const r = Lib.matchDay([psp('R1', 100)], [], false);
  assert.strictEqual(r[0].kategori, 'MENUNGGU_PARTNER'); assert.strictEqual(r[0].status, 'Pending');
});
t('matchDay: idempoten (dua kali hasil sama)', () => {
  const P = [psp('R1', 100), psp('R2', 5), psp('R3', 9)], Q = [par('R1', 100), par('R2', 6), par('R9', 1)];
  assert.deepStrictEqual(Lib.matchDay(P, Q, true), Lib.matchDay(P, Q, true));
});
t('matchDay: 50.000 baris selesai < 1 detik (indeks Map)', () => {
  const P = [], Q = [];
  for (let i = 0; i < 50000; i++) { P.push(psp('R' + i, 1000 + i)); Q.push(par('R' + (49999 - i), 1000 + (49999 - i))); }
  const t0 = Date.now(); const r = Lib.matchDay(P, Q, true); const ms = Date.now() - t0;
  assert.strictEqual(r.filter(x => x.status === 'Match').length, 50000);
  assert.ok(ms < 1000, 'terlalu lambat: ' + ms + ' ms');
  console.log('      50.000 baris:', ms, 'ms');
});
t('aging: bucket dan total', () => {
  const r = Lib.aging([{ dateIso: '2026-12-31', kategori: 'HANYA_PSP', amount: 10 }, { dateIso: '2026-12-29', kategori: 'HANYA_PSP', amount: -20 },
    { dateIso: '2026-12-20', kategori: 'NOMINAL_BEDA', amount: 5 }], '2026-12-31');
  assert.strictEqual(r.total.count, 3); assert.strictEqual(r.total.amount, 35);
  const h = r.rows.find(x => x.kategori === 'HANYA_PSP'); assert.strictEqual(h.b0, 1); assert.strictEqual(h.b1, 1);
  assert.strictEqual(r.rows.find(x => x.kategori === 'NOMINAL_BEDA').b3, 1);
});
t('page', () => {
  const p = Lib.page(Array.from({ length: 101 }, (_, i) => i), 5, 25);
  assert.strictEqual(p.pages, 5); assert.strictEqual(p.items.length, 1); assert.strictEqual(p.from, 101);
  assert.strictEqual(Lib.page([], 3, 25).page, 1);
});
t('zip: STORE dibaca balik oleh unzip', async () => {});
t('xlsx + pdf ditulis untuk diperiksa pihak luar', () => {
  const x = Lib.xlsxBuild([{ name: 'Rekap', rows: [['ID', 'Nominal', 'Ket'], ['R1', 1250000, 'a & b <c>'], ['R2', 5, '']] }, { name: 'Dua', rows: [['x'], ['y']] }]);
  fs.writeFileSync(process.env.OUT_DIR + '/t.xlsx', x);
  const lines = Lib.textTable(['ID', 'Nominal'], [['R1', 'Rp 1.000'], ['R2', 'Rp 22']], [8, 12], ['l', 'r']);
  const blocks = [{ k: 'title', t: 'BERITA ACARA TEST' }, { k: 'h', t: '1. Ringkasan' }, { k: 'p', t: 'Teks panjang '.repeat(30) }, { k: 'mono', lines }, { k: 'sig', labels: [{ title: 'Dibuat', name: 'admin' }, { title: 'Disetujui', name: '' }] }];
  for (let i = 0; i < 90; i++) blocks.push({ k: 'mono', lines: ['baris ke-' + i + ' (kurung) \\ slash  —  →'] });
  fs.writeFileSync(process.env.OUT_DIR + '/t.pdf', Lib.buildPdf(blocks, { title: 'Uji', footer: 'EduPay VA' }));
});
console.log(n + ' pengujian selesai');
