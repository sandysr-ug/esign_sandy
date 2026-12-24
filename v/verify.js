const $ = id => document.getElementById(id);

// GitHub Pages perlu sekitar satu menit untuk memuat catatan baru, jadi catatan juga
// dicari langsung di repo. Pages didahulukan karena salinan di sana selalu diperbarui,
// sedangkan raw.githubusercontent.com bisa menahan versi lama sekitar lima menit.
async function load(id) {
  let offline = false;
  for (const url of [
    `${TTD.base}data/${id}.json`,
    `https://raw.githubusercontent.com/${TTD.owner}/${TTD.repo}/HEAD/data/${id}.json`,
  ]) {
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      if (r.ok) return await r.json();
      if (r.status !== 404) offline = true;
    } catch { offline = true; }
  }
  if (offline) throw new Error('offline');
  return null;
}

(async () => {
  const id = (new URLSearchParams(location.search).get('id') || '').toUpperCase();
  let rec = null;
  try {
    if (TTD.idPattern.test(id)) rec = await load(id);
  } catch {
    $('title').textContent = 'Catatan belum bisa dimuat';
    $('msg').textContent = 'Periksa koneksi internet, lalu muat ulang halaman ini.';
    return;
  }
  if (!rec) {
    $('title').textContent = 'Barcode tidak terdaftar';
    $('title').className = 'bad';
    $('msg').textContent = 'Tidak ada dokumen dengan nomor barcode ini. Kalau dokumennya baru saja ditandatangani, coba lagi beberapa menit lagi.';
    return;
  }
  $('title').textContent = 'Barcode terdaftar';
  $('title').className = 'ok';
  $('msg').textContent = 'Cocokkan nama dan tanggal di bawah ini dengan dokumen yang Anda pegang.';
  for (const k of ['nama', 'penandatangan', 'id']) $(k).textContent = rec[k];
  $('tanggal').textContent = TTD.tanggal(rec.tanggal);
  $('source').href = `https://github.com/${TTD.owner}/${TTD.repo}/blob/HEAD/data/${id}.json`;
  $('found').hidden = $('check').hidden = false;
  $('file').onchange = async ev => {
    const f = ev.target.files[0];
    if (!f) return;
    const same = await TTD.sha256(await f.arrayBuffer()) === rec.sha256;
    $('result').className = same ? 'ok' : 'bad';
    $('result').textContent = same
      ? 'File ini asli dan tidak berubah sejak ditandatangani.'
      : 'File ini berbeda dari file yang ditandatangani. Hasil scan, foto, atau file yang disimpan ulang juga akan berbeda.';
  };
})();
