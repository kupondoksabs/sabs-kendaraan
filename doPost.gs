/**
 * TEMPEL di Code.gs (di bawah doGet). Membuat backend bisa dipanggil dari GitHub Pages.
 * Setelah menempel: Deploy > Manage deployments > Edit > New version.
 * Web app harus: Execute as = Me, Who has access = Anyone.
 */
function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = String(req.fn || '');
    // Hanya fungsi publik berawalan "api" yang boleh dipanggil dari luar.
    if (!/^api[A-Z][A-Za-z0-9_]*$/.test(fn) || typeof globalThis[fn] !== 'function') throw new Error('Fungsi tidak dikenal.');
    const args = Array.isArray(req.args) ? req.args : [];
    out = { ok: true, data: globalThis[fn].apply(null, args) };
  } catch (err) {
    out = { ok: false, error: String(err && err.message ? err.message : err).replace(/^Error:\s*/, '') };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
