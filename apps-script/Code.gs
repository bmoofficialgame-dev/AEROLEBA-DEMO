/**
 * =====================================================================
 *  AEROLEBA Vuelo · Servidor de perfiles (Google Apps Script)
 * ---------------------------------------------------------------------
 *  Vive dentro de la hoja de Google de la cuenta dedicada de la escuela.
 *  - Pestaña «Pilotos» y pestaña «Aviones»: un perfil por fila.
 *  - Drive: carpetas «Pilotos/<Nombre completo>» y «Aviones/<Matrícula>»
 *    con los PDF de cada perfil.
 *  - Contraseñas cifradas (nunca salen de aquí), intentos fallidos,
 *    sesiones y permisos por rol.
 *
 *  Solo guarda datos de pilotos y aviones. Nada de vuelos, rutas ni meteo.
 *  No edites este archivo salvo los valores de AJUSTES si lo necesitas.
 * =====================================================================
 */
var VERSION = '1.0.0';

var AJUSTES = {
  INTENTOS_MAXIMOS: 5,        // intentos fallidos antes de inhabilitar la cuenta (alumnos e instructores)
  ESPERA_ADMIN_MIN: 15,       // el administrador no se bloquea: espera estos minutos tras fallar 5 veces
  HORAS_SESION: 12,           // a las 12 h hay que volver a iniciar sesión, sí o sí
  MAX_SESIONES: 2,            // sesiones abiertas a la vez por cuenta; al entrar en una tercera se cierra la más antigua
  LONGITUD_MIN_CLAVE: 6,
  VUELTAS_HASH: 300,
  TROZO: 45000                // caracteres por celda de datos (Google admite 50.000)
};

var HOJA = { U: 'Pilotos', A: 'Aviones', ACC: 'Accesos', SES: 'Sesiones' };
var CARPETA = { U: 'Pilotos', A: 'Aviones', BORRADOS: '_Eliminados' };

var COLS = {
  U: ['ID', 'Nombre completo', 'Rol', 'Email (acceso)', 'DNI / Pasaporte', 'Teléfono', 'Teléfono de emergencia 1', 'Teléfono de emergencia 2',
    'Nº de licencia', 'Licencias y habilitaciones', 'Caducidad DNI', 'Clase médico', 'Caducidad médico', 'Nivel de inglés', 'Caducidad inglés',
    'Peso (kg)', 'Documentos PDF', 'Estado', 'Carpeta en Drive', 'ID carpeta', 'Actualizado'],
  A: ['ID', 'Matrícula', 'Modelo', 'Nº de serie', 'Equipo COM', 'Equipo SSR', 'Equipo ADS', 'ELT', 'Estela', 'Combustible',
    'Capacidad total', 'Capacidad útil', 'MTOW', 'Unidades (masa · brazo · combustible)', 'Caducidad ARC', 'Caducidad seguro',
    'Otras caducidades', 'Pesaje verificado', 'Documentos PDF', 'Estado', 'Carpeta en Drive', 'ID carpeta', 'Actualizado'],
  ACC: ['ID', 'Email', 'Hash', 'Sal', 'Intentos fallidos', 'Bloqueada', 'Espera hasta', 'Último acceso', 'Clave cambiada'],
  SES: ['Token (hash)', 'ID usuario', 'Creada', 'Caduca', 'Último uso']
};

var ROLES = { admin: 'Administrador', instructor: 'Instructor', alumno: 'Alumno' };
var DOC_U = { idc: 'Identificación · DNI', med: 'Certificado médico', lic: 'Licencias', eng: 'Competencia lingüística · Inglés', solo: 'Documentación adicional', other: 'Documentación adicional' };
var DOC_A = { arc: 'Certificado de revisión ARC', coa: 'Certificado de aeronavegabilidad', cor: 'Certificado de matrícula', radio: 'Licencia de estación de aeronave', noise: 'Certificado de niveles de ruido', ins: 'Certificado de seguro', maint: 'Programa de mantenimiento', wbcert: 'Certificado masa y centrado', wbtpl: 'Plantilla mass & balance', poh: 'POH + suplementario', chk: 'Check list', dmg: 'Mapa de daños', mel: 'Lista de diferidos', fak: 'Botiquín', ext: 'Extintor', other: 'Documentación adicional' };
var LIC = { PPL: 'PPL(A)', LAPL: 'LAPL(A)', CPL: 'CPL(A)', ATPL: 'ATPL(A)', SEP: 'SEP', MEP: 'MEP', NIGHT: 'Nocturna', IR: 'IR', FI: 'FI', OTHER: 'Otra' };

/* =====================================================================
   Entrada web
   ===================================================================== */
function doGet() { return json_({ ok: true, app: 'AEROLEBA Vuelo', version: VERSION }); }

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_request', message: 'Petición no válida' }); }
  try {
    var out = route_(req) || {};
    out.ok = true; out.v = VERSION;
    return json_(out);
  } catch (err) {
    if (err && err.code) { var o = { ok: false, error: err.code, message: err.message }; if (err.extra) for (var k in err.extra) o[k] = err.extra[k]; return json_(o); }
    console.error(err && err.stack || err);
    return json_({ ok: false, error: 'server', message: 'Error en el servidor: ' + (err && err.message || err) });
  }
}

function route_(r) {
  switch (r.action) {
    case 'ping': return { app: 'AEROLEBA Vuelo' };
    case 'login': return withLock_(function () { return login_(r.email, r.password); });
    case 'logout': return logout_(r.token);
    case 'pull': return pull_(auth_(r.token), r.rev);
    case 'push': { var me = auth_(r.token); needAdmin_(me); return withLock_(function () { return push_(me, r.ops || []); }); }
    case 'upload': { var me2 = auth_(r.token); needAdmin_(me2); return withLock_(function () { return upload_(r); }); }
    case 'download': return download_(auth_(r.token), r.driveId);
    case 'setPassword': { var me3 = auth_(r.token); needAdmin_(me3); return withLock_(function () { return setPassword_(r.userId, r.password, me3); }); }
    case 'unlock': { var me4 = auth_(r.token); needAdmin_(me4); return withLock_(function () { return unlock_(r.userId); }); }
    default: fail_('bad_request', 'Acción desconocida');
  }
}

/* =====================================================================
   Acceso: login, sesiones, permisos
   ===================================================================== */
function login_(email, password) {
  email = String(email || '').trim().toLowerCase();
  if (!email || !password) fail_('bad', 'Escribe tu correo y tu contraseña.');
  var u = findUserByEmail_(email);
  if (!u) { Utilities.sleep(400); fail_('bad', 'Correo o contraseña incorrectos.'); }
  var rec = u.rec;
  if (rec.disabled) fail_('disabled', 'Esta cuenta está inhabilitada. Habla con el administrador de la escuela.');
  var acc = accRow_(rec.id);
  if (!acc || !acc.hash) fail_('nopwd', 'Tu cuenta aún no tiene contraseña. Pídesela al administrador de la escuela.');
  var isAdmin = rec.role === 'admin', now = Date.now();
  if (!isAdmin && acc.locked) fail_('locked', 'Cuenta inhabilitada por demasiados intentos fallidos. Solo el administrador puede reactivarla.');
  if (isAdmin && acc.until && acc.until > now) fail_('wait', 'Demasiados intentos. Vuelve a probar en ' + Math.ceil((acc.until - now) / 60000) + ' min.');
  if (hash_(password, acc.salt) !== acc.hash) {
    acc.fails = (acc.fails || 0) + 1;
    var left = AJUSTES.INTENTOS_MAXIMOS - acc.fails;
    if (left <= 0) {
      if (isAdmin) { acc.until = now + AJUSTES.ESPERA_ADMIN_MIN * 60000; acc.fails = 0; saveAcc_(acc); fail_('wait', 'Demasiados intentos. Vuelve a probar en ' + AJUSTES.ESPERA_ADMIN_MIN + ' min.'); }
      acc.locked = true; saveAcc_(acc); bumpRev_();
      fail_('locked', 'Has fallado ' + AJUSTES.INTENTOS_MAXIMOS + ' veces. Tu cuenta queda inhabilitada hasta que el administrador la reactive.');
    }
    saveAcc_(acc);
    fail_('bad', 'Correo o contraseña incorrectos.' + (left <= 3 ? (left === 1 ? ' Te queda 1 intento.' : ' Te quedan ' + left + ' intentos.') : ''), { left: left });
  }
  acc.fails = 0; acc.until = 0; acc.last = now; saveAcc_(acc);
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var exp = now + AJUSTES.HORAS_SESION * 3600000;
  cleanSessions_();
  limitSessions_(rec.id, AJUSTES.MAX_SESIONES - 1);
  var sh = sheet_(HOJA.SES, COLS.SES, true);
  sh.appendRow([txt_(sha_(token)), txt_(rec.id), new Date(now), new Date(exp), new Date(now)]);
  return { token: token, exp: exp, user: meOf_(rec) };
}

function logout_(token) {
  if (!token) return {};
  var h = sha_(token), sh = sheet_(HOJA.SES, COLS.SES, true), v = sh.getDataRange().getValues();
  for (var i = v.length - 1; i >= 1; i--) if (v[i][0] === h) sh.deleteRow(i + 1);
  return {};
}

function auth_(token) {
  if (!token) fail_('auth', 'Inicia sesión de nuevo.');
  var h = sha_(token), sh = sheet_(HOJA.SES, COLS.SES, true), v = sh.getDataRange().getValues(), now = Date.now();
  for (var i = 1; i < v.length; i++) {
    if (v[i][0] !== h) continue;
    if (toMs_(v[i][3]) < now || toMs_(v[i][2]) + AJUSTES.HORAS_SESION * 3600000 < now) { sh.deleteRow(i + 1); fail_('auth', 'Han pasado 12 horas: vuelve a iniciar sesión.'); }
    var u = findRec_('U', String(v[i][1]));
    if (!u) fail_('auth', 'Tu usuario ya no existe.');
    if (u.rec.disabled) fail_('auth', 'Tu cuenta ha sido inhabilitada por el administrador.');
    var acc = accRow_(u.rec.id);
    if (!acc || !acc.hash) fail_('auth', 'Inicia sesión de nuevo.');
    if (u.rec.role !== 'admin' && acc.locked) fail_('auth', 'Tu cuenta está inhabilitada por intentos fallidos.');
    return { rec: u.rec, role: u.rec.role, tokenHash: h };
  }
  fail_('auth', 'Tu sesión se ha cerrado (quizá porque has entrado desde otros dos dispositivos o ha cambiado tu contraseña). Vuelve a iniciar sesión.');
}
function needAdmin_(me) { if (me.role !== 'admin') fail_('forbidden', 'Solo el administrador puede modificar los perfiles.'); }
function meOf_(rec) { return { id: rec.id, name: rec.name || '', role: rec.role || 'alumno', email: rec.email || '' }; }

/* Qué perfiles ve cada rol */
function visibleUser_(me, rec) {
  if (me.role === 'admin') return true;
  if (rec.id === me.rec.id) return true;
  if (rec.disabled) return false;
  if (me.role === 'instructor') return rec.role === 'instructor' || rec.role === 'alumno';
  return rec.role === 'instructor';
}
function visibleAc_(me, rec) { return me.role === 'admin' || !rec.disabled; }

/* =====================================================================
   Lectura: todos los perfiles que el usuario puede ver
   ===================================================================== */
function pull_(me, rev) {
  var cur = getRev_();
  var base = { rev: cur, me: meOf_(me.rec) };
  if (rev && Number(rev) === cur) { base.same = true; return base; }
  var users = readAll_('U').filter(function (x) { return visibleUser_(me, x.rec); });
  var acs = readAll_('A').filter(function (x) { return visibleAc_(me, x.rec); });
  var accs = me.role === 'admin' ? accMap_() : {};
  base.users = users.map(function (x) {
    var r = x.rec; r._folder = x.folderUrl || '';
    if (me.role === 'admin') { var a = accs[r.id] || {}; r._acc = { pwd: !!a.hash, fails: a.fails || 0, locked: !!a.locked, last: a.last || 0 }; }
    return r;
  });
  base.aircraft = acs.map(function (x) { x.rec._folder = x.folderUrl || ''; return x.rec; });
  if (me.role === 'admin') {
    base.links = { sheet: SpreadsheetApp.getActiveSpreadsheet().getUrl(), pilots: rootFolder_('U').getUrl(), aircraft: rootFolder_('A').getUrl() };
  }
  return base;
}

/* =====================================================================
   Escritura (solo administrador)
   ===================================================================== */
function push_(me, ops) {
  var res = [];
  for (var i = 0; i < ops.length; i++) {
    var op = ops[i];
    try {
      if (op.op === 'up') res.push(upsert_(me, op.kind, op.rec));
      else if (op.op === 'del') res.push(remove_(me, op.kind, op.id));
      else res.push({ id: op.id, ok: false, error: 'Operación desconocida' });
    } catch (err) {
      res.push({ id: op.id || (op.rec && op.rec.id), ok: false, error: err.message || String(err) });
    }
  }
  bumpRev_();
  return { results: res, rev: getRev_() };
}

function clean_(rec) {
  var o = {};
  for (var k in rec) if (k.charAt(0) !== '_') o[k] = rec[k];
  return o;
}

function upsert_(me, kind, rec) {
  if (kind !== 'U' && kind !== 'A') throw new Error('Tipo desconocido');
  if (!rec || !rec.id) throw new Error('Perfil sin identificador');
  rec = clean_(rec);
  if (!Array.isArray(rec.files)) rec.files = [];
  var old = findRec_(kind, rec.id);
  if (kind === 'U') {
    rec.email = String(rec.email || '').trim().toLowerCase();
    if (!ROLES[rec.role]) rec.role = 'alumno';
    if (rec.email) {
      var dup = readAll_('U').filter(function (x) { return x.rec.id !== rec.id && String(x.rec.email || '').toLowerCase() === rec.email; })[0];
      if (dup) throw new Error('El correo ' + rec.email + ' ya lo usa ' + (dup.rec.name || 'otro usuario') + '. Cada usuario necesita un correo distinto.');
    }
    if (rec.id === me.rec.id) {
      if (rec.role !== 'admin') throw new Error('No puedes quitarte a ti mismo el rol de administrador.');
      if (rec.disabled) throw new Error('No puedes inhabilitar tu propia cuenta.');
    }
    if (old && old.rec.role === 'admin' && (rec.role !== 'admin' || rec.disabled) && countAdmins_(rec.id) === 0) throw new Error('Debe quedar al menos un administrador activo.');
  }
  // Conserva los enlaces a Drive que ya existían y manda a la papelera los PDF quitados
  if (old) {
    var oldFiles = old.rec.files || [], byId = {};
    oldFiles.forEach(function (f) { byId[f.id] = f; });
    rec.files.forEach(function (f) { var o = byId[f.id]; if (o && o.driveId && !f.driveId) f.driveId = o.driveId; });
    var keep = {}; rec.files.forEach(function (f) { if (f.driveId) keep[f.driveId] = 1; });
    oldFiles.forEach(function (f) { if (f.driveId && !keep[f.driveId]) { try { DriveApp.getFileById(f.driveId).setTrashed(true); } catch (e) { } } });
  }
  var folder = itemFolder_(kind, rec, old ? old.folderId : '');
  writeRec_(kind, rec, folder, old ? old.row : 0);
  if (old && (folderName_(kind, old.rec) !== folderName_(kind, rec) || (old.rec.files || []).length !== rec.files.length)) renameFiles_(kind, rec);
  return { id: rec.id, ok: true, folder: folder.getUrl() };
}

function remove_(me, kind, id) {
  var old = findRec_(kind, id);
  if (!old) return { id: id, ok: true };
  if (kind === 'U') {
    if (id === me.rec.id) throw new Error('No puedes eliminar tu propia cuenta.');
    if (old.rec.role === 'admin' && countAdmins_(id) === 0) throw new Error('Debe quedar al menos un administrador.');
  }
  if (old.folderId) {
    try { var f = DriveApp.getFolderById(old.folderId); f.moveTo(subFolder_(rootFolder_(kind), CARPETA.BORRADOS)); f.setName(f.getName() + ' (eliminado ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd') + ')'); } catch (e) { }
  }
  sheet_(HOJA[kind], COLS[kind]).deleteRow(old.row);
  if (kind === 'U') {
    var acc = accRow_(id); if (acc) sheet_(HOJA.ACC, COLS.ACC, true).deleteRow(acc.row);
    dropSessions_(id);
  }
  return { id: id, ok: true };
}

function upload_(r) {
  var kind = r.kind, found = findRec_(kind, r.id);
  if (!found) fail_('missing', 'El perfil aún no está en la hoja.');
  var rec = found.rec, meta = (rec.files || []).filter(function (f) { return f.id === r.fileId; })[0];
  if (!meta) { meta = { id: r.fileId, kind: r.docKind || 'other', name: r.name || 'documento', type: r.mime || 'application/pdf' }; rec.files = (rec.files || []).concat([meta]); }
  if (meta.driveId) { try { DriveApp.getFileById(meta.driveId); return { driveId: meta.driveId, rev: getRev_() }; } catch (e) { } }
  var folder = itemFolder_(kind, rec, found.folderId);
  var label = (kind === 'U' ? DOC_U : DOC_A)[meta.kind] || 'Documento';
  var blob = Utilities.newBlob(Utilities.base64Decode(r.b64), meta.type || r.mime || 'application/pdf', 'documento');
  var file = folder.createFile(blob);
  file.setDescription('AEROLEBA Vuelo · ' + (kind === 'U' ? (rec.name || '') : (rec.reg || '')) + ' · ' + label + ' · archivo original: ' + (meta.name || ''));
  meta.driveId = file.getId();
  renameFiles_(kind, rec);
  writeRec_(kind, rec, folder, found.row);
  bumpRev_();
  return { driveId: meta.driveId, rev: getRev_() };
}

/* Nombre en Drive: «Documento - NOMBRE COMPLETO» o «Documento - MATRÍCULA» (+ número si hay varios del mismo tipo) */
function driveName_(kind, rec, f, n) {
  var label = (kind === 'U' ? DOC_U : DOC_A)[f.kind] || 'Documento';
  var owner = String(kind === 'U' ? (rec.name || 'Sin nombre') : (rec.reg || 'Sin matrícula')).trim().toUpperCase();
  var ext = /pdf/i.test(f.type || '') || /\.pdf$/i.test(f.name || '') ? '.pdf' : /jpe?g/i.test(f.type || '') ? '.jpg' : /png/i.test(f.type || '') ? '.png' : '';
  return (label + ' - ' + owner + (n > 1 ? ' (' + n + ')' : '') + ext).replace(/[\\\/:*?"<>|]+/g, ' ');
}
function renameFiles_(kind, rec) {
  var count = {};
  (rec.files || []).forEach(function (f) {
    if (!f.driveId) return;
    var k = f.kind === 'solo' ? 'other' : f.kind; count[k] = (count[k] || 0) + 1;
    var want = driveName_(kind, rec, f, count[k]);
    try { var file = DriveApp.getFileById(f.driveId); if (file.getName() !== want) file.setName(want); } catch (e) { }
  });
}

function download_(me, driveId) {
  if (!driveId) fail_('bad_request', 'Falta el archivo');
  var ok = false;
  readAll_('U').forEach(function (x) { if (!ok && visibleUser_(me, x.rec) && (x.rec.files || []).some(function (f) { return f.driveId === driveId; })) ok = true; });
  if (!ok) readAll_('A').forEach(function (x) { if (!ok && visibleAc_(me, x.rec) && (x.rec.files || []).some(function (f) { return f.driveId === driveId; })) ok = true; });
  if (!ok) fail_('forbidden', 'No tienes acceso a este documento.');
  var f = DriveApp.getFileById(driveId), b = f.getBlob();
  return { b64: Utilities.base64Encode(b.getBytes()), mime: b.getContentType(), name: f.getName() };
}

function setPassword_(userId, password, me) {
  var u = findRec_('U', userId);
  if (!u) fail_('missing', 'Ese usuario aún no está guardado en la hoja. Espera unos segundos y repite.');
  password = String(password || '');
  if (password.length < AJUSTES.LONGITUD_MIN_CLAVE) fail_('weak', 'La contraseña debe tener al menos ' + AJUSTES.LONGITUD_MIN_CLAVE + ' caracteres.');
  var acc = accRow_(userId) || { id: userId };
  acc.email = u.rec.email || ''; acc.salt = Utilities.getUuid(); acc.hash = hash_(password, acc.salt);
  acc.fails = 0; acc.locked = false; acc.until = 0; acc.changed = Date.now();
  saveAcc_(acc);
  dropSessions_(userId, me && me.tokenHash);
  bumpRev_();
  return { rev: getRev_() };
}

function unlock_(userId) {
  var acc = accRow_(userId);
  if (acc) { acc.fails = 0; acc.locked = false; acc.until = 0; saveAcc_(acc); }
  bumpRev_();
  return { rev: getRev_() };
}

/* =====================================================================
   Hoja de cálculo
   ===================================================================== */
function sheet_(name, cols, hidden) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#002B4E').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    if (hidden) sh.hideSheet();
  }
  return sh;
}

function headers_(sh) { var lc = sh.getLastColumn(); return lc ? sh.getRange(1, 1, 1, lc).getValues()[0].map(String) : []; }

function readAll_(kind) {
  var sh = sheet_(HOJA[kind], COLS[kind]), v = sh.getDataRange().getValues();
  if (v.length < 2) return [];
  var h = v[0].map(String), iId = h.indexOf('ID'), iF = h.indexOf('ID carpeta'), iU = h.indexOf('Carpeta en Drive');
  var chunkCols = []; h.forEach(function (x, i) { var m = /^Datos (\d+)$/.exec(x); if (m) chunkCols.push([+m[1], i]); });
  chunkCols.sort(function (a, b) { return a[0] - b[0]; });
  var out = [];
  for (var r = 1; r < v.length; r++) {
    var id = String(v[r][iId] || ''); if (!id) continue;
    var j = chunkCols.map(function (c) { var s = String(v[r][c[1]] || ''); return s.charAt(0) === '~' ? s.slice(1) : s; }).join('');
    var rec; try { rec = JSON.parse(j); } catch (e) { continue; }
    rec.id = id;
    out.push({ row: r + 1, id: id, rec: rec, folderId: String(v[r][iF] || ''), folderUrl: String(v[r][iU] || '') });
  }
  return out;
}
function findRec_(kind, id) { return readAll_(kind).filter(function (x) { return x.id === id; })[0] || null; }
function findUserByEmail_(email) { return readAll_('U').filter(function (x) { return String(x.rec.email || '').trim().toLowerCase() === email; })[0] || null; }
function countAdmins_(exceptId) { return readAll_('U').filter(function (x) { return x.rec.id !== exceptId && x.rec.role === 'admin' && !x.rec.disabled; }).length; }

function writeRec_(kind, rec, folder, row) {
  var sh = sheet_(HOJA[kind], COLS[kind]);
  var json = JSON.stringify(rec), chunks = [];
  for (var i = 0; i < json.length; i += AJUSTES.TROZO) chunks.push('~' + json.slice(i, i + AJUSTES.TROZO));
  var h = headers_(sh);
  // columnas que falten (por si alguien las borró) y columnas de datos suficientes
  COLS[kind].forEach(function (c) { if (h.indexOf(c) < 0) { h.push(c); sh.getRange(1, h.length).setValue(c).setFontWeight('bold'); } });
  for (var k = 1; k <= chunks.length; k++) { var name = 'Datos ' + k; if (h.indexOf(name) < 0) { h.push(name); sh.getRange(1, h.length).setValue(name).setFontWeight('bold').setFontColor('#9AA5B1'); } }
  var vals = readable_(kind, rec, folder), line = h.map(function (c) {
    var m = /^Datos (\d+)$/.exec(c); if (m) return chunks[+m[1] - 1] || '';
    return vals.hasOwnProperty(c) ? vals[c] : '';
  });
  if (!row) { row = sh.getLastRow() + 1; }
  sh.getRange(row, 1, 1, h.length).setValues([line]);
}

/* Columnas legibles para consultar la hoja a simple vista */
function readable_(kind, r, folder) {
  var o = { 'ID': txt_(r.id), 'Carpeta en Drive': folder ? folder.getUrl() : '', 'ID carpeta': folder ? txt_(folder.getId()) : '', 'Actualizado': new Date(), 'Estado': r.disabled ? 'Inhabilitado' : 'Activo' };
  var docs = (r.files || []).length;
  o['Documentos PDF'] = docs ? docs + (docs === 1 ? ' documento' : ' documentos') : 'Ninguno';
  if (kind === 'U') {
    o['Nombre completo'] = txt_(r.name); o['Rol'] = ROLES[r.role] || txt_(r.role); o['Email (acceso)'] = txt_(r.email);
    o['DNI / Pasaporte'] = txt_(r.dni); o['Teléfono'] = txt_(r.phone); o['Teléfono de emergencia 1'] = txt_(r.emerg1); o['Teléfono de emergencia 2'] = txt_(r.emerg2);
    o['Nº de licencia'] = txt_(r.licNo);
    o['Licencias y habilitaciones'] = txt_((r.lics || []).map(function (l) { return (l.type === 'OTHER' && l.name ? l.name : (LIC[l.type] || l.type)) + (l.exp ? ' (cad. ' + l.exp + ')' : ''); }).join(', '));
    o['Caducidad DNI'] = txt_(r.idExp); o['Clase médico'] = txt_(r.medClass); o['Caducidad médico'] = txt_(r.medExp);
    o['Nivel de inglés'] = txt_(r.engLevel); o['Caducidad inglés'] = txt_(r.engExp); o['Peso (kg)'] = r.mass === '' || r.mass == null ? '' : r.mass;
  } else {
    var fu = r.fuel || {}, mb = r.mb || {}, dx = r.dexp || {}, d = r.docs || {};
    o['Matrícula'] = txt_(r.reg); o['Modelo'] = txt_(r.type); o['Nº de serie'] = txt_(r.sn);
    o['Equipo COM'] = txt_(r.eqCom); o['Equipo SSR'] = txt_(r.eqSsr); o['Equipo ADS'] = txt_(r.eqAds); o['ELT'] = txt_(r.eqElt);
    o['Estela'] = txt_(r.wake); o['Combustible'] = txt_(r.fuelType);
    o['Capacidad total'] = fu.total == null ? '' : fu.total; o['Capacidad útil'] = fu.usable == null ? '' : fu.usable; o['MTOW'] = mb.mtow == null ? '' : mb.mtow;
    o['Unidades (masa · brazo · combustible)'] = txt_([r.massUnit, r.armUnit, r.fuelUnit].filter(String).join(' · '));
    o['Caducidad ARC'] = txt_(d.arcExp); o['Caducidad seguro'] = txt_(d.insExp);
    o['Otras caducidades'] = txt_(Object.keys(dx).filter(function (k) { return dx[k]; }).map(function (k) { return (DOC_A[k] || k) + ': ' + dx[k]; }).join(' · '));
    o['Pesaje verificado'] = r.verified ? 'Sí' : 'No';
  }
  return o;
}
/* Fuerza texto en la celda (evita que «+34…» o «2027-01-01» se conviertan en fórmula o fecha) */
function txt_(s) { s = s == null ? '' : String(s); return s ? "'" + s : ''; }

/* ---------- Accesos (contraseñas cifradas) ---------- */
function accMap_() {
  var v = sheet_(HOJA.ACC, COLS.ACC, true).getDataRange().getValues(), m = {};
  for (var i = 1; i < v.length; i++) if (v[i][0]) m[String(v[i][0])] = accFrom_(v[i], i + 1);
  return m;
}
function accFrom_(r, row) { return { row: row, id: String(r[0]), email: String(r[1] || ''), hash: String(r[2] || ''), salt: String(r[3] || ''), fails: Number(r[4]) || 0, locked: r[5] === true || r[5] === 'Sí', until: toMs_(r[6]), last: toMs_(r[7]), changed: toMs_(r[8]) }; }
function accRow_(id) { return accMap_()[id] || null; }
function saveAcc_(a) {
  var sh = sheet_(HOJA.ACC, COLS.ACC, true);
  var line = [txt_(a.id), txt_(a.email), txt_(a.hash), txt_(a.salt), a.fails || 0, a.locked ? 'Sí' : 'No', a.until ? new Date(a.until) : '', a.last ? new Date(a.last) : '', a.changed ? new Date(a.changed) : ''];
  if (!a.row) { var cur = accRow_(a.id); a.row = cur ? cur.row : sh.getLastRow() + 1; }
  sh.getRange(a.row, 1, 1, line.length).setValues([line]);
}
function dropSessions_(userId, keepHash) {
  var sh = sheet_(HOJA.SES, COLS.SES, true), v = sh.getDataRange().getValues();
  for (var i = v.length - 1; i >= 1; i--) if (String(v[i][1]) === userId && v[i][0] !== keepHash) sh.deleteRow(i + 1);
}
/* Deja como mucho «keep» sesiones de ese usuario (cierra las más antiguas) */
function limitSessions_(userId, keep) {
  var sh = sheet_(HOJA.SES, COLS.SES, true), v = sh.getDataRange().getValues(), mine = [];
  for (var i = 1; i < v.length; i++) if (String(v[i][1]) === userId) mine.push({ row: i + 1, at: toMs_(v[i][2]) });
  mine.sort(function (a, b) { return a.at - b.at; });
  var drop = mine.slice(0, Math.max(0, mine.length - keep)).map(function (x) { return x.row; }).sort(function (a, b) { return b - a; });
  drop.forEach(function (r) { sh.deleteRow(r); });
}
function cleanSessions_() {
  var sh = sheet_(HOJA.SES, COLS.SES, true), v = sh.getDataRange().getValues(), now = Date.now();
  for (var i = v.length - 1; i >= 1; i--) if (toMs_(v[i][3]) < now) sh.deleteRow(i + 1);
}

/* =====================================================================
   Drive
   ===================================================================== */
function rootFolder_(kind) {
  var p = PropertiesService.getScriptProperties(), key = 'folder_' + kind, id = p.getProperty(key);
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { } }
  var it = DriveApp.getRootFolder().getFoldersByName(CARPETA[kind]);
  var folder = it.hasNext() ? it.next() : DriveApp.getRootFolder().createFolder(CARPETA[kind]);
  p.setProperty(key, folder.getId());
  return folder;
}
function subFolder_(parent, name) { var it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
function folderName_(kind, rec) {
  var n = kind === 'U' ? String(rec.name || '').trim() || 'Sin nombre' : String(rec.reg || '').trim() || 'Sin matrícula';
  return n.replace(/[\\\/:*?"<>|]+/g, ' ').trim();
}
function itemFolder_(kind, rec, folderId) {
  var name = folderName_(kind, rec), f = null;
  if (folderId) { try { f = DriveApp.getFolderById(folderId); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) f = rootFolder_(kind).createFolder(name);
  else if (f.getName() !== name) f.setName(name);
  return f;
}

/* =====================================================================
   Utilidades
   ===================================================================== */
function withLock_(fn) { var l = LockService.getScriptLock(); l.waitLock(30000); try { return fn(); } finally { l.releaseLock(); } }
function getRev_() { return Number(PropertiesService.getScriptProperties().getProperty('rev')) || 1; }
function bumpRev_() { var p = PropertiesService.getScriptProperties(); p.setProperty('rev', String(getRev_() + 1)); }
function fail_(code, msg, extra) { var e = new Error(msg); e.code = code; e.extra = extra; throw e; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function sha_(s) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)); }
function hash_(password, salt) { var h = salt + '|' + password; for (var i = 0; i < AJUSTES.VUELTAS_HASH; i++) h = sha_(h + '|' + salt); return h; }
function toMs_(v) { if (!v) return 0; if (v instanceof Date) return v.getTime(); var n = Number(v); if (n) return n; var d = new Date(v); return isNaN(d) ? 0 : d.getTime(); }
function newId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 12); }

/* =====================================================================
   Menú de la hoja (para instalar y para emergencias)
   ===================================================================== */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('AEROLEBA Vuelo')
    .addItem('1 · Instalar (pestañas y carpetas)', 'instalar')
    .addItem('2 · Crear administrador', 'crearAdministrador')
    .addSeparator()
    .addItem('Cambiar la contraseña de un usuario', 'menuCambiarClave')
    .addItem('Reactivar una cuenta bloqueada', 'menuDesbloquear')
    .addItem('Ver la dirección del servidor', 'menuVerUrl')
    .addToUi();
}

function instalar() {
  sheet_(HOJA.U, COLS.U); sheet_(HOJA.A, COLS.A); sheet_(HOJA.ACC, COLS.ACC, true); sheet_(HOJA.SES, COLS.SES, true);
  var ss = SpreadsheetApp.getActiveSpreadsheet(), first = ss.getSheets()[0];
  if (first && /^(Hoja|Sheet)\s*1$/.test(first.getName()) && first.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(first);
  [HOJA.U, HOJA.A].forEach(function (n) { var sh = ss.getSheetByName(n); sh.setColumnWidth(1, 110); sh.setColumnWidth(2, 200); });
  rootFolder_('U'); rootFolder_('A');
  if (!PropertiesService.getScriptProperties().getProperty('rev')) PropertiesService.getScriptProperties().setProperty('rev', '1');
  ui_('Instalado', 'Listo: pestañas «Pilotos» y «Aviones» creadas, y carpetas «Pilotos» y «Aviones» en Drive.\n\nAhora usa «2 · Crear administrador».');
}

function crearAdministrador() {
  var ui = SpreadsheetApp.getUi();
  var n = ui.prompt('Crear administrador', 'Nombre completo del administrador:', ui.ButtonSet.OK_CANCEL); if (n.getSelectedButton() !== ui.Button.OK) return;
  var e = ui.prompt('Crear administrador', 'Correo con el que entrará en la app:', ui.ButtonSet.OK_CANCEL); if (e.getSelectedButton() !== ui.Button.OK) return;
  var p = ui.prompt('Crear administrador', 'Contraseña (mínimo ' + AJUSTES.LONGITUD_MIN_CLAVE + ' caracteres):', ui.ButtonSet.OK_CANCEL); if (p.getSelectedButton() !== ui.Button.OK) return;
  var p2 = ui.prompt('Crear administrador', 'Repite la contraseña:', ui.ButtonSet.OK_CANCEL); if (p2.getSelectedButton() !== ui.Button.OK) return;
  if (p.getResponseText() !== p2.getResponseText()) return ui.alert('Las dos contraseñas no coinciden. Vuelve a empezar.');
  var email = e.getResponseText().trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return ui.alert('Ese correo no parece válido.');
  if (p.getResponseText().length < AJUSTES.LONGITUD_MIN_CLAVE) return ui.alert('La contraseña es demasiado corta.');
  withLock_(function () {
    var ex = findUserByEmail_(email);
    var rec = ex ? ex.rec : { id: newId_(), name: n.getResponseText().trim(), role: 'admin', email: email, dni: '', phone: '', emerg1: '', emerg2: '', licNo: '', lics: [], files: [], idExp: '', medExp: '', medClass: '2', engExp: '', engLevel: '', mass: 80, instructor: '' };
    rec.role = 'admin'; rec.disabled = false;
    var folder = itemFolder_('U', rec, ex ? ex.folderId : '');
    writeRec_('U', rec, folder, ex ? ex.row : 0);
    setPassword_(rec.id, p.getResponseText(), null);
  });
  ui.alert('Administrador creado. Ya puedes entrar en la app con ' + email + '.');
}

function menuCambiarClave() {
  var ui = SpreadsheetApp.getUi();
  var e = ui.prompt('Cambiar contraseña', 'Correo del usuario:', ui.ButtonSet.OK_CANCEL); if (e.getSelectedButton() !== ui.Button.OK) return;
  var u = findUserByEmail_(e.getResponseText().trim().toLowerCase()); if (!u) return ui.alert('No hay ningún usuario con ese correo.');
  var p = ui.prompt('Cambiar contraseña', 'Nueva contraseña para ' + (u.rec.name || '') + ':', ui.ButtonSet.OK_CANCEL); if (p.getSelectedButton() !== ui.Button.OK) return;
  var p2 = ui.prompt('Cambiar contraseña', 'Repite la contraseña:', ui.ButtonSet.OK_CANCEL); if (p2.getSelectedButton() !== ui.Button.OK) return;
  if (p.getResponseText() !== p2.getResponseText()) return ui.alert('Las dos contraseñas no coinciden. Vuelve a empezar.');
  try { withLock_(function () { setPassword_(u.rec.id, p.getResponseText(), null); }); ui.alert('Contraseña cambiada. La cuenta queda desbloqueada.'); } catch (err) { ui.alert(err.message); }
}
function menuDesbloquear() {
  var ui = SpreadsheetApp.getUi();
  var e = ui.prompt('Reactivar cuenta', 'Correo del usuario:', ui.ButtonSet.OK_CANCEL); if (e.getSelectedButton() !== ui.Button.OK) return;
  var u = findUserByEmail_(e.getResponseText().trim().toLowerCase()); if (!u) return ui.alert('No hay ningún usuario con ese correo.');
  withLock_(function () { unlock_(u.rec.id); });
  ui.alert('Cuenta reactivada: ' + (u.rec.name || u.rec.email));
}
function menuVerUrl() {
  var url = ''; try { url = ScriptApp.getService().getUrl(); } catch (e) { }
  ui_('Dirección del servidor', url ? 'Copia esta dirección en la app (pantalla de inicio de sesión → Conectar con el servidor):\n\n' + url : 'Aún no has implementado la aplicación web. Ve a Extensiones → Apps Script → Implementar → Nueva implementación.');
}
function ui_(t, m) { try { SpreadsheetApp.getUi().alert(t, m, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { console.log(t + ': ' + m); } }
