/**
 * MD TUSHER CHICKEN FARM
 * Google Apps Script backend + HTML Service frontend.
 * No Cloudflare Worker, no external API server.
 *
 * One-time setup:
 * 1) Set ADMIN_PASSWORD in setInitialAdminPassword() prompt (function stores salted hash only).
 * 2) Run initializeFarm() once and authorize Google Sheets + Drive.
 * 3) Deploy as Web App: Execute as Me; Who has access: Anyone.
 */
const FARM = {
  DRIVE_FOLDER_ID: '19SiuEIowYLhVB4OlE3jqcOqDUVBpm2d2',
  DB_NAME: 'MD TUSHER CHICKEN FARM DATABASE',
  SESSION_SECONDS: 21600,
  TABS: {
    chickens: ['_rowId','json','updatedAt'],
    batches: ['_rowId','json','updatedAt'],
    ledger: ['_rowId','json','updatedAt'],
    health: ['_rowId','json','updatedAt']
  }
};

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('MD TUSHER CHICKEN FARM')
    .addMetaTag('viewport','width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}
function include(filename) { return HtmlService.createHtmlOutputFromFile(filename).getContent(); }

function initializeFarm() {
  const props = PropertiesService.getScriptProperties();
  const folder = DriveApp.getFolderById(FARM.DRIVE_FOLDER_ID); // validates the supplied Drive folder
  let dbId = props.getProperty('FARM_DB_ID');
  let ss;
  if (dbId) {
    ss = SpreadsheetApp.openById(dbId);
  } else {
    ss = SpreadsheetApp.create(FARM.DB_NAME);
    DriveApp.getFileById(ss.getId()).moveTo(folder);
    props.setProperty('FARM_DB_ID', ss.getId());
  }
  Object.keys(FARM.TABS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.appendRow(FARM.TABS[name]);
    sh.setFrozenRows(1);
  });
  // Remove default empty sheet if it is not one of our tables.
  ss.getSheets().forEach(sh => {
    if (!Object.keys(FARM.TABS).includes(sh.getName()) && ss.getSheets().length > 1 && sh.getLastRow() === 0) ss.deleteSheet(sh);
  });
  return 'Database ready. Spreadsheet ID: ' + ss.getId();
}

/**
 * Configure INITIAL_ADMIN_PASSWORD in Apps Script Project Settings > Script Properties,
 * then run this function once. It stores only a salted hash and deletes the plaintext property.
 */
function setInitialAdminPassword() {
  const props = PropertiesService.getScriptProperties();
  const password = props.getProperty('INITIAL_ADMIN_PASSWORD');
  if (!password || password.length < 12) {
    throw new Error('Project Settings > Script Properties-এ INITIAL_ADMIN_PASSWORD নামে কমপক্ষে 12 অক্ষরের password দিন, তারপর আবার Run করুন।');
  }
  const salt = Utilities.getUuid() + Utilities.getUuid();
  const hash = _hashPassword_(password, salt);
  props.setProperties({ADMIN_SALT:salt, ADMIN_HASH:hash}, true);
  props.deleteProperty('INITIAL_ADMIN_PASSWORD');
  return 'Admin password configured. Plaintext setup property has been deleted.';
}

function login(password) {
  const props = PropertiesService.getScriptProperties();
  const salt = props.getProperty('ADMIN_SALT');
  const expected = props.getProperty('ADMIN_HASH');
  if (!salt || !expected) throw new Error('Admin password is not configured. Run setInitialAdminPassword() first.');
  const actual = _hashPassword_(String(password || ''), salt);
  if (!_constantTimeEqual_(actual, expected)) {
    Utilities.sleep(700);
    throw new Error('পাসওয়ার্ড সঠিক নয়। আবার চেষ্টা করুন।');
  }
  const token = Utilities.getUuid().replace(/-/g,'') + Utilities.getUuid().replace(/-/g,'');
  CacheService.getScriptCache().put('session_' + token, 'admin', FARM.SESSION_SECONDS);
  return {ok:true, token:token, expiresIn:FARM.SESSION_SECONDS};
}
function logout(token) {
  if (token) CacheService.getScriptCache().remove('session_' + token);
  return {ok:true};
}
function _requireAdmin_(token) {
  if (!token || CacheService.getScriptCache().get('session_' + token) !== 'admin') {
    throw new Error('সেশন শেষ হয়েছে। আবার Admin Login করুন।');
  }
}
function _hashPassword_(password, salt) {
  // Multiple salted SHA-256 rounds; password is never sent to or stored in browser storage.
  let value = salt + ':' + password;
  for (let i=0; i<12000; i++) {
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
    value = Utilities.base64EncodeWebSafe(bytes);
  }
  return value;
}
function _constantTimeEqual_(a,b) {
  a=String(a); b=String(b);
  if (a.length !== b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
function _db_() {
  const id=PropertiesService.getScriptProperties().getProperty('FARM_DB_ID');
  if(!id) throw new Error('Database not initialized. Run initializeFarm() first.');
  return SpreadsheetApp.openById(id);
}
function _validType_(type) {
  if (!Object.prototype.hasOwnProperty.call(FARM.TABS,type)) throw new Error('Invalid record type.');
}
function _all_(type) {
  _validType_(type);
  const sh=_db_().getSheetByName(type), values=sh.getDataRange().getValues();
  return values.slice(1).filter(r=>r[1]).map(r=>{const o=JSON.parse(r[1]);o._rowId=String(r[0]);return o;});
}
function _syncDriveVisibility_(record, isPublic) {
  const ids = (record.driveFileIds || (record.driveFileId ? [record.driveFileId] : [])).filter(Boolean);
  ids.forEach(id => {
    try {
      const file=DriveApp.getFileById(id);
      if (isPublic) file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      else file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.VIEW);
    } catch(err) { console.warn('Drive visibility update failed for '+id+': '+err); }
  });
}
function getPublicData() {
  return {
    chickens:_all_('chickens').filter(x=>x.isPublic && x.status!=='মৃত'),
    batches:_all_('batches').filter(x=>x.isPublic),
    gallery:_all_('chickens').filter(x=>x.isPublic && (x.photoUrls||x.photoUrl))
      .flatMap(x=>(x.photoUrls||[x.photoUrl]).filter(Boolean).map(url=>({url:url,name:x.name||x.id||'Farm chicken'})))
  };
}
function getAdminData(token) {
  _requireAdmin_(token);
  const result={}; Object.keys(FARM.TABS).forEach(t=>result[t]=_all_(t));
  return result;
}
function saveRecord(token,type,record) {
  _requireAdmin_(token); _validType_(type);
  if(!record || typeof record!=='object') throw new Error('Invalid record.');
  const lock=LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh=_db_().getSheetByName(type);
    const clean=Object.assign({},record);
    clean._rowId=clean._rowId || Utilities.getUuid();
    if(type==='chickens' && !clean.id) throw new Error('Chicken ID required.');
    if(type==='batches' && !clean.id) throw new Error('Batch ID required.');
    // Enforce unique IDs for chicken and batch records.
    if(type==='chickens' || type==='batches') {
      const duplicate=_all_(type).some(x=>x.id===clean.id && x._rowId!==clean._rowId);
      if(duplicate) throw new Error('এই ID আগে থেকেই আছে। আলাদা ID ব্যবহার করুন।');
    }
    const values=sh.getDataRange().getValues(); let row=0;
    for(let i=1;i<values.length;i++) if(String(values[i][0])===String(clean._rowId)){row=i+1;break;}
    const data=[clean._rowId,JSON.stringify(clean),new Date()];
    if(row) sh.getRange(row,1,1,3).setValues([data]); else sh.appendRow(data);
    _syncDriveVisibility_(clean,!!clean.isPublic);
    return {ok:true,record:clean};
  } finally { lock.releaseLock(); }
}
function deleteRecord(token,type,rowId) {
  _requireAdmin_(token); _validType_(type);
  const lock=LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh=_db_().getSheetByName(type), values=sh.getDataRange().getValues();
    for(let i=1;i<values.length;i++) if(String(values[i][0])===String(rowId)) {
      const old=JSON.parse(values[i][1]); _syncDriveVisibility_(old,false); sh.deleteRow(i+1); return {ok:true};
    }
    throw new Error('Record not found.');
  } finally {lock.releaseLock();}
}
function uploadFile(token, file) {
  _requireAdmin_(token);
  if(!file || !file.data || !file.name) throw new Error('File not found.');
  if(file.data.length > 6500000) throw new Error('প্রতি ফাইল ৫ MB-এর মধ্যে রাখুন।');
  const mime=String(file.mimeType||'');
  if(!/^image\/(jpeg|png|webp|gif)$/.test(mime) && mime!=='application/pdf') throw new Error('শুধু JPG, PNG, WEBP, GIF অথবা PDF আপলোড করা যাবে।');
  const bytes=Utilities.base64Decode(file.data);
  const blob=Utilities.newBlob(bytes,mime,file.name.replace(/[^\w.\- ()]/g,'_'));
  const folder=DriveApp.getFolderById(FARM.DRIVE_FOLDER_ID);
  const saved=folder.createFile(blob); // private until the admin publishes the record
  const id=saved.getId();
  return {fileId:id,url:'https://drive.google.com/thumbnail?id='+id+'&sz=w1200',name:saved.getName()};
}
function getFarmSetupStatus() {
  const p=PropertiesService.getScriptProperties();
  return {passwordReady:!!p.getProperty('ADMIN_HASH'),databaseReady:!!p.getProperty('FARM_DB_ID')};
}