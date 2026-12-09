/**
 * SABS Kendaraan — handler Web App Apps Script.
 *
 * Tempel file ini di project Apps Script yang sama dengan fungsi api* bisnis.
 * Deploy > New deployment > Web app:
 *   Execute as: Me
 *   Who has access: Anyone
 * Setelah perubahan: Deploy > Manage deployments > Edit > New version.
 *
 * Client mengirim POST text/plain agar tidak memicu OPTIONS preflight.
 * Semua error dikembalikan sebagai JSON; ContentService tidak mendukung
 * custom HTTP status, sehingga client membaca envelope {ok, data/error}.
 */
var SABS_PUBLIC_FUNCTIONS = [
  'apiLogin', 'apiLogout', 'apiChangePassword', 'apiInit', 'apiFxInit',
  'apiBackupNow', 'apiBudget', 'apiBudgetItems', 'apiBulkAction', 'apiCekItems',
  'apiCekList', 'apiChecklistTasks', 'apiCopyBudget', 'apiCopyWeek', 'apiDashboard',
  'apiDeleteActivity', 'apiDeleteUsage', 'apiDokDelete', 'apiDokList', 'apiDriverPhotos',
  'apiDriverRecap', 'apiDriverRecap2', 'apiDrivers', 'apiFinishTask', 'apiFollowUp',
  'apiIncidentList', 'apiIncidentSave', 'apiLastKm', 'apiListUsers', 'apiLPJ',
  'apiMissedTasks', 'apiMyRecap', 'apiMyTasks', 'apiOpsAlerts', 'apiPendingVerif',
  'apiRabCommit', 'apiRabPreview', 'apiRabSheets', 'apiRecentTemplates', 'apiSaveActivity',
  'apiSaveBudgetBatch', 'apiSaveCek', 'apiSaveDokumentasi', 'apiSaveDriver',
  'apiSaveDriverPhoto', 'apiSaveOpsSettings', 'apiSaveSchedule', 'apiSaveSettings',
  'apiSaveTransaction', 'apiSaveUsage', 'apiSaveUser', 'apiSaveVehicle', 'apiSetJenis',
  'apiSetLock', 'apiSetScheduleStatus', 'apiStartTask', 'apiTransactions',
  'apiTransactionsRange', 'apiTrend', 'apiUncheckTask', 'apiUploadPhoto', 'apiUsageList',
  'apiVehicleHistory', 'apiVehicles', 'apiVerifyTasks', 'apiWeek', 'apiWeekRecap'
];

function sabsJson_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return sabsJson_({ ok: true, service: 'sabs-kendaraan-api', status: 'online', version: '2026-01' });
}

function sabsResolve_(name) {
  if (SABS_PUBLIC_FUNCTIONS.indexOf(name) < 0) throw new Error('Fungsi tidak dikenal.');
  var fn = globalThis[name];
  if (typeof fn !== 'function') throw new Error('Fungsi ' + name + ' belum tersedia di Code.gs.');
  return fn;
}

function doPost(e) {
  var out;
  try {
    var raw = (e && e.postData && e.postData.contents) || '{}';
    var req = JSON.parse(raw);
    var fn = String(req.fn || '');
    var args = Array.isArray(req.args) ? req.args : [];
    if (fn !== 'apiLogin' && fn !== 'apiLogout' && !args.length) throw new Error('SESI_BERAKHIR');
    var handler = sabsResolve_(fn);
    out = { ok: true, data: handler.apply(null, args) };
  } catch (err) {
    var message = String(err && err.message ? err.message : err).replace(/^Error:\s*/, '');
    out = { ok: false, error: message || 'Terjadi kesalahan di server.' };
  }
  return sabsJson_(out);
}
