// Dipakai bersama oleh halaman tanda tangan (index.html) dan halaman verifikasi (v/).
// Nama akun dan repo dibaca otomatis dari alamat GitHub Pages:
//   https://AKUN.github.io/REPO/
// Kalau memakai domain sendiri, isi MANUAL di bawah ini.
const MANUAL = { owner: '', repo: '' };

const TTD = (() => {
  const base = new URL('.', document.currentScript.src);
  const owner = MANUAL.owner || base.hostname.split('.')[0];
  const repo = MANUAL.repo || base.pathname.split('/').filter(Boolean)[0] || base.hostname;
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
    'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  return {
    owner, repo,
    base: base.href,
    idPattern: /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/,
    // '2026-12-24' menjadi '24 Desember 2026'
    tanggal(iso) {
      const [y, m, d] = iso.split('-').map(Number);
      return `${d} ${BULAN[m - 1]} ${y}`;
    },
    async sha256(bytes) {
      const h = await crypto.subtle.digest('SHA-256', bytes);
      return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
    },
  };
})();
