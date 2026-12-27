// Everything that is saved. Text lives in the shared database, pictures in shared file storage.
//   friends/<id>  { name, bio, character, color, photo, claim, addedBy, at }
//   notes/<id>    { text, kind, color, style, to, by, byName, at, edited, hearts:{friendId:bool} }
//   folders/<id>  { name, color, by, at }      (each friend also has a folder whose id is the friend's id)
//   photos/<id>   { asset, caption, folder, by, byName, at }
//   settings/gallery { name }
const LISTS = ['friends', 'notes', 'folders', 'photos', 'settings'];
export const state = {
  friends: [], notes: [], folders: [], photos: [], settings: [],
  status: 'loading',           // loading | slow | ready | offline
  isOwner: false, canWrite: true, uid: null, assets: undefined,
};
let db = null;
const fresh = new Set();
const watchers = [];
const emit = () => watchers.forEach(fn => fn());
export const onChange = fn => watchers.push(fn);

export const local = {
  get(k) { try { return localStorage.getItem('friend-gallery.' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('friend-gallery.' + k, v); } catch { /* private browsing */ } },
};
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export async function start() {
  const use = name => window.claude?.use ? window.claude.use(name).catch(() => null) : Promise.resolve(null);
  const slow = setTimeout(() => { if (state.status === 'loading') { state.status = 'slow'; emit(); } }, 10000);
  use('assets').then(a => { state.assets = a; emit(); });
  const [database, user] = await Promise.all([use('db'), use('user')]);
  db = database;
  if (user) {
    state.uid = await user.id();
    state.isOwner = await user.isOwner();
    state.canWrite = (await user.can('data.write')) !== false;
  }
  if (!db) { clearTimeout(slow); state.status = 'offline'; return emit(); }
  for (const name of LISTS) {
    db.collection(name).onSnapshot(snap => {
      state[name] = snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (b.at || 0) - (a.at || 0));
      if (!snap.metadata.fromCache) fresh.add(name);
      if (fresh.size === LISTS.length) { clearTimeout(slow); state.status = 'ready'; }
      emit();
    }, () => { clearTimeout(slow); state.status = 'offline'; emit(); });
  }
}

// ---- who is here ----
export const friend = id => state.friends.find(f => f.id === id);
export function me() {
  if (state.uid) return state.friends.find(f => f.claim === state.uid);
  const f = friend(local.get('me'));   // no account id here, so this browser remembers the player
  return f?.claim === 'device' ? f : undefined;
}
export const claimable = f => !f.claim || f.claim === 'device';
export async function claim(id) {
  await save('friends', id, { claim: state.uid || 'device' });
  local.set('me', id);
}

// ---- who may change what ----
const mine = by => !!by && by === me()?.id;
export const may = {
  editItem: x => state.canWrite && mine(x.by),
  deleteItem: x => state.canWrite && (mine(x.by) || state.isOwner),
  editFolder: f => state.canWrite && (mine(f.by) || state.isOwner),
  editFriend: f => state.canWrite && !!me() && (f.id === me().id || !f.claim),
  removeFriend: f => state.canWrite && !!me() && (f.id === me().id || state.isOwner || (!f.claim && mine(f.addedBy))),
};

// ---- writes ----
export const create = (list, data, id = newId()) => db.doc(`${list}/${id}`).set({ ...data, at: Date.now() }).then(() => id);
export const save = (list, id, data) => db.doc(`${list}/${id}`).update(data);
export const remove = (list, id) => db.doc(`${list}/${id}`).delete();
export const nameGallery = name => db.doc('settings/gallery').set({ name });
export const galleryName = () => state.settings.find(s => s.id === 'gallery')?.name || 'Friend Gallery';

const deleteFile = id => state.assets && id ? state.assets.delete(id).catch(() => {}) : null;
export async function deletePhoto(p) { await remove('photos', p.id); await deleteFile(p.asset); }

// Pictures in a deleted folder go back to the folder of whoever uploaded them.
export async function deleteFolder(f) {
  for (const p of state.photos.filter(p => p.folder === f.id)) {
    await save('photos', p.id, { folder: friend(p.by) ? p.by : me().id });
  }
  await remove('folders', f.id);
}
// A removed friend's pictures stay, in an ordinary folder with the same id.
export async function removeFriend(f) {
  if (state.photos.some(p => p.folder === f.id)) {
    await create('folders', { name: `${f.name}'s pictures`.slice(0, 40), color: f.color, by: me().id }, f.id);
  }
  await remove('friends', f.id);
  await deleteFile(f.photo);
}

// ---- pictures ----
export const pictureUrl = id => /^[\w-]{6,80}$/.test(id || '') ? '/_blob/' + id : '';

// Re-drawing a picture shrinks it and drops hidden data such as where it was taken. GIFs are kept as they are.
async function prepare(file, max, square) {
  if (file.type === 'image/gif' && !square) return file;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h);
    const [sx, sy, sw, sh] = square ? [(w - side) / 2, (h - side) / 2, side, side] : [0, 0, w, h];
    const k = Math.min(1, max / Math.max(sw, sh));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('encode')), 'image/jpeg', 0.86));
  } catch {
    throw { code: 'unreadable' };
  } finally { URL.revokeObjectURL(url); }
}
export async function upload(file, { max = 1800, square = false } = {}) {
  const blob = await prepare(file, max, square);
  const send = () => state.assets.upload(blob, { type: blob.type });
  try { return (await send()).id; }
  catch (e) {
    if (e?.code !== 'store_unavailable') throw e;
    await new Promise(r => setTimeout(r, 1200));
    return (await send()).id;
  }
}
export async function changePhoto(f, file) {
  const id = await upload(file, { max: 360, square: true });
  await save('friends', f.id, { photo: id });
  await deleteFile(f.photo);
}

export function explain(e) {
  switch (e?.code) {
    case 'unreadable': return "This browser can't open that picture. Try a JPG or PNG version.";
    case 'invalid_argument': case 'not_granted': return "You can look but not save yet. Ask the gallery's owner to make you an Editor.";
    case 'quota_or_state': case 'quota_exceeded': return 'The gallery is full. Delete some pictures or notes, then try again.';
    case 'too_large': return 'That file is over the 32 MB limit.';
    case 'unsupported_type': return e.message || "That kind of file can't be uploaded.";
    case 'rate_limited': case 'resource_exhausted': return 'Too many saves at once. Wait a moment, then try again.';
    default: return "That didn't save. Check your connection and try again.";
  }
}
