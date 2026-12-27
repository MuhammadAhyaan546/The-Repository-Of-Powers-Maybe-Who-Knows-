import { sprite, scene, CHARACTERS, COLORS, color } from './sprites.js';
import * as S from './store.js';
const { state, me, friend, may } = S;

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const day = ms => ms ? new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const KINDS = { sweet: ['heart', 'red', 'Sweet message'], random: ['star', 'gold', 'Random thought'], joke: ['laugh', 'pink', 'Inside joke'], reminder: ['bell', 'cyan', 'Reminder'] };
const NOTE_COLORS = ['gold', 'pink', 'blue', 'peach', 'green', 'white'];
const STYLES = { sticky: 'Sticky note', paper: 'Scrapbook paper', dialog: 'Game dialog' };
const filter = { kind: '', by: '', sort: 'new' };
const pick = (key, set, fallback) => Object.hasOwn(set, key || '') ? key : fallback;

// ===================== small pieces =====================
const avatar = (f, size = 48) => {
  const url = S.pictureUrl(f?.photo);
  return url ? `<img class="avatar" src="${url}" width="${size}" height="${size}" alt="">`
    : `<span class="avatar" style="width:${size}px;height:${size}px">${sprite(f?.character, f?.color, Math.round(size * .75))}</span>`;
};
const authorName = x => friend(x.by)?.name || x.byName || 'A friend';
const header = (title, icon, key, extra = '') => `<h2 class="section-header">${sprite(icon, key, 28)}<span>${title}</span>${extra}</h2>`;
const section = (body, cls = '') => `<section class="section ${cls}">${body}</section>`;
const empty = (text, act, label) => `<div class="dialog-box"><p>${text}<span class="dialog-cursor"></span></p>${act && state.canWrite ? `<button class="btn gold" data-act="${act}">${label}</button>` : ''}</div>`;

// Each friend has a folder, then come the custom ones.
function folders() {
  const own = me();
  const people = [...state.friends].sort((a, b) => (b.id === own?.id) - (a.id === own?.id) || a.name.localeCompare(b.name))
    .map(f => ({ id: f.id, name: f.id === own?.id ? 'My pictures' : f.name, color: f.color, friend: f }));
  return [...people, ...state.folders.filter(c => !friend(c.id))];
}
const folderById = id => folders().find(f => f.id === id);
const inFolder = id => state.photos.filter(p => p.folder === id);

function noteCard(n) {
  const kind = KINDS[pick(n.kind, KINDS, 'sweet')], f = friend(n.by), to = friend(n.to);
  const hearts = Object.entries(n.hearts || {}).filter(([, on]) => on === true).map(([id]) => id);
  const loved = hearts.includes(me()?.id);
  return `<article class="note ${pick(n.style, STYLES, 'sticky')}" style="--note:${color(n.color)}">
    <div class="note-top">${sprite(kind[0], kind[1], 22)}<span>${kind[2]}</span></div>
    ${to ? `<p class="note-to">To ${esc(to.name)}</p>` : ''}
    <p class="note-text">${esc(n.text)}</p>
    <div class="note-by">${avatar(f, 36)}<span><b>${esc(authorName(n))}</b><small>${day(n.at)}${n.edited ? ', edited' : ''}</small></span></div>
    <div class="note-actions">
      <button data-act="heart" data-id="${esc(n.id)}" aria-pressed="${loved}" aria-label="${loved ? 'Remove heart' : 'Add heart'}, ${hearts.length} so far">${sprite('heart', loved ? 'red' : 'white', 20)} ${hearts.length}</button>
      ${may.editItem(n) ? `<button data-act="note" data-id="${esc(n.id)}">Edit</button>` : ''}
      ${may.deleteItem(n) ? `<button data-act="delete-note" data-id="${esc(n.id)}">Delete</button>` : ''}
    </div></article>`;
}
const photoCard = p => `<button class="polaroid" data-act="open" data-id="${esc(p.id)}">
  <img src="${S.pictureUrl(p.asset)}" alt="${esc(p.caption || 'Picture by ' + authorName(p))}" loading="lazy">
  <span class="cap">${esc(p.caption) || '&nbsp;'}</span><small>${esc(authorName(p))}, ${day(p.at)}</small></button>`;
function folderCard(f) {
  const pics = inFolder(f.id);
  return `<a class="folder" href="#folder-${esc(f.id)}" style="--folder:${color(f.color)}">
    <span class="folder-art"><span class="folder-back"></span>
      ${pics.slice(0, 3).map(p => `<img src="${S.pictureUrl(p.asset)}" alt="" loading="lazy">`).join('')}
      <span class="folder-front">${f.friend ? sprite(f.friend.character, f.color === 'white' ? 'blue' : 'white', 40) : sprite('star', f.color === 'white' ? 'blue' : 'white', 36)}</span></span>
    <b>${esc(f.name)}</b><small>${plural(pics.length, 'picture')}</small></a>`;
}
const friendCard = f => `<a class="player" href="#friend-${esc(f.id)}" style="--player:${color(f.color)}">
  ${avatar(f, 96)}<b>${esc(f.name)}</b>${f.id === me()?.id ? '<em>You</em>' : ''}
  <span class="player-bio">${esc(f.bio) || 'No bio yet'}</span>
  <small>${plural(state.notes.filter(n => n.by === f.id).length, 'note')}, ${plural(inFolder(f.id).length, 'picture')}</small></a>`;

// ===================== views =====================
function bar(label, n, cls) {
  const goal = Math.max(10, Math.ceil((n + 1) / 10) * 10);
  return `<div class="health-bar-container"><span class="health-label">${label}</span><div class="health-bar"><div class="health-fill ${cls}" style="width:${Math.max(2, n / goal * 100)}%"></div></div><span class="health-num">${n}/${goal}</span></div>`;
}
const views = {
  home() {
    const crew = state.friends.slice().reverse(), own = me();
    return `<div class="hero">${scene()}
      <div class="title-block"><div class="title-stars" aria-hidden="true">* * * * * * *</div>
        <h1>${esc(S.galleryName())}</h1>
        <p class="subtitle">Our own little corner of the internet</p>
        ${own ? `<button class="press-start" data-act="note">[ Leave a note ]</button>` : `<button class="press-start" data-act="me">[ Press start ]</button>`}
      </div>
      <div class="crew">${crew.slice(0, 8).map((f, i) => `<button data-act="jump" data-id="${esc(f.id)}" style="--d:${i * -.35}s"><span>${esc(f.name)}</span>${sprite(f.character, f.color, 52)}</button>`).join('')}
        ${state.canWrite ? `<button class="slot" data-act="friend" aria-label="Add friend"><span>Add</span><i aria-hidden="true">+</i></button>` : ''}</div>
      <div class="ground"></div></div>`
      + section(header('Memory bank', 'house', 'peach', own ? '<button class="btn small" data-act="rename-gallery">Rename gallery</button>' : '')
        + `<div class="bank"><div class="dialog-box"><p>${own ? `Welcome back, ${esc(own.name)}! ` : 'Welcome, player! '}${state.notes.length + state.photos.length ? 'Every note and picture here adds to our story.' : 'Our story starts with the first note or picture.'}<span class="dialog-cursor"></span></p></div>
        <div>${bar('Notes', state.notes.length, 'hp')}${bar('Pics', state.photos.length, 'mp')}${bar('Pals', state.friends.length, 'xp')}</div></div>`)
      + section(header('Latest notes', 'heart', 'red', '<a class="more" href="#notes">See all</a>')
        + (state.notes.length ? `<div class="notes">${state.notes.slice(0, 3).map(noteCard).join('')}</div>` : empty('No notes yet. Say something sweet, silly or very specific.', 'note', 'Write the first note')))
      + section(header('Latest pictures', 'star', 'gold', '<a class="more" href="#gallery">See all</a>')
        + (state.photos.length ? `<div class="photos">${state.photos.slice(0, 6).map(photoCard).join('')}</div>` : empty('The album is empty. Add a picture you would hate to lose.', 'upload', 'Add pictures')));
  },
  notes() {
    let list = state.notes.filter(n => (!filter.kind || n.kind === filter.kind) && (!filter.by || n.by === filter.by));
    if (filter.sort === 'old') list = list.slice().reverse();
    const chip = (k, label) => `<button class="tag" data-act="kind" data-id="${k}" aria-pressed="${filter.kind === k}">${label}</button>`;
    return section(header('Notes', 'heart', 'red', state.canWrite ? '<button class="btn gold" data-act="note">+ New note</button>' : '')
      + `<div class="tools"><div class="tag-list">${chip('', 'All')}${Object.entries(KINDS).map(([k, v]) => chip(k, v[2])).join('')}</div>
        <div class="selects"><label>From <select id="f-by" data-change="by"><option value="">Everyone</option>${state.friends.map(f => `<option value="${esc(f.id)}" ${filter.by === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label>
        <label>Order <select id="f-sort" data-change="sort"><option value="new">Newest first</option><option value="old" ${filter.sort === 'old' ? 'selected' : ''}>Oldest first</option></select></label></div></div>`
      + (list.length ? `<div class="notes">${list.map(noteCard).join('')}</div>`
        : state.notes.length ? empty('No notes match. Try another kind or friend.') : empty('No notes yet. Say something sweet, silly or very specific.', 'note', 'Write the first note')), 'wide');
  },
  gallery() {
    const all = folders(), add = state.canWrite ? '<button class="folder new" data-act="folder"><span class="folder-art"><i>+</i></span><b>New folder</b><small>Trips, parties, pets</small></button>' : '';
    return section(header('Picture folders', 'star', 'gold', state.canWrite ? '<button class="btn gold" data-act="upload">+ Add pictures</button>' : '')
      + (state.friends.length ? '' : empty('Every friend gets a folder here as soon as they join.', 'me', 'Join the gallery'))
      + `<div class="folders">${all.map(folderCard).join('')}${add}</div>`, 'wide')
      + (state.photos.length ? section(header('All pictures', 'heart', 'pink') + `<div class="photos">${state.photos.map(photoCard).join('')}</div>`, 'wide') : '');
  },
  friends() {
    return section(header('Choose a player', 'cat', 'peach', state.canWrite ? '<button class="btn gold" data-act="friend">+ Add friend</button>' : '')
      + (state.friends.length ? `<div class="players">${state.friends.slice().reverse().map(friendCard).join('')}</div>` : empty('Nobody here yet. Be player one.', 'me', 'Join the gallery')), 'wide')
      + (state.isOwner ? section(header('Invite your friends', 'bell', 'cyan') + `<ol class="steps"><li>Open this page's Share menu on claude.ai.</li><li>Invite each friend by email and choose Editor, so they can save notes and pictures.</li><li>When they open the link, they press Start and pick their player.</li></ol>`) : '');
  },
  folder(id) {
    const f = folderById(id);
    if (!f) return missing('folder', '#gallery');
    const pics = inFolder(id);
    return `<a class="back" href="#gallery">&lt; All folders</a>` + section(
      header(esc(f.name), f.friend ? f.friend.character : 'star', f.color, state.canWrite ? `<button class="btn gold" data-act="upload" data-id="${esc(id)}">+ Add pictures</button>` : '')
      + `<div class="row"><span>${plural(pics.length, 'picture')}</span>${f.friend ? `<a class="btn small" href="#friend-${esc(id)}">Profile</a>` : may.editFolder(f) ? `<button class="btn small" data-act="folder" data-id="${esc(id)}">Edit folder</button><button class="btn small red" data-act="delete-folder" data-id="${esc(id)}">Delete folder</button>` : ''}</div>`
      + (pics.length ? `<div class="photos">${pics.map(photoCard).join('')}</div>` : empty('This folder is empty.')), 'wide');
  },
  friend(id) {
    const f = friend(id);
    if (!f) return missing('friend', '#friends');
    const pics = inFolder(id), notes = state.notes.filter(n => n.by === id || n.to === id);
    return `<a class="back" href="#friends">&lt; All friends</a>` + section(`<div class="profile" style="--player:${color(f.color)}">${avatar(f, 144)}
        <div><h2>${esc(f.name)}</h2><p>${esc(f.bio) || 'No bio yet.'}</p><p class="since">Joined ${day(f.at)}</p>
        <div class="row">${may.editFriend(f) ? `<button class="btn" data-act="friend" data-id="${esc(id)}">Edit profile</button>` : ''}
        ${state.canWrite && f.id !== me()?.id ? `<button class="btn gold" data-act="note" data-to="${esc(id)}">Leave a note</button>` : ''}
        ${may.removeFriend(f) ? `<button class="btn red" data-act="remove-friend" data-id="${esc(id)}">${f.id === me()?.id ? 'Leave gallery' : 'Remove'}</button>` : ''}</div></div></div>`, 'wide')
      + section(header('Pictures', 'star', 'gold', `<a class="more" href="#folder-${esc(id)}">Open folder</a>`) + (pics.length ? `<div class="photos">${pics.slice(0, 8).map(photoCard).join('')}</div>` : empty('No pictures in this folder yet.')), 'wide')
      + section(header('Notes from and to', 'heart', 'red') + (notes.length ? `<div class="notes">${notes.map(noteCard).join('')}</div>` : empty('No notes yet.')), 'wide');
  },
};
const missing = (what, href) => `<a class="back" href="${href}">&lt; Back</a>` + section(empty(`That ${what} isn't here any more.`));

// ===================== drawing the page =====================
let lastHtml = '', lastRoute = '';
function route() {
  const hash = location.hash.slice(1), m = hash.match(/^(folder|friend)-(.+)$/);
  return m ? [m[1], m[2]] : [['home', 'notes', 'gallery', 'friends'].includes(hash) ? hash : 'home'];
}
function render() {
  const [name, id] = route(), key = name + (id || ''), view = $('#view');
  let html;
  if (state.status === 'ready') html = (state.canWrite ? '' : `<div class="note-box"><p>You're viewing this gallery. To add notes and pictures, ask its owner to make you an Editor.</p></div>`) + views[name](id);
  else if (state.status === 'offline') html = section(empty("The shared memories can't be opened here. Sign in to claude.ai and open the gallery's link again."));
  else html = section(`<div class="loading">${sprite('heart', 'red', 64)}<p>${state.status === 'slow' ? "This is taking a while. I'll keep trying, so check your connection." : 'Loading memories'}<span class="dialog-cursor"></span></p></div>`);
  const moved = key !== lastRoute;
  if (html !== lastHtml) {
    const focus = document.activeElement?.id;
    view.innerHTML = lastHtml = html;
    if (focus) view.querySelector('#' + CSS.escape(focus))?.focus();
  }
  if (moved) {
    if (lastRoute) { wipe(); scrollTo(0, 0); }
    lastRoute = key;
    view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
  }
  const tab = { folder: 'gallery', friend: 'friends' }[name] || name;
  document.querySelectorAll('#nav a').forEach(a => a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const own = me(), total = state.notes.length + state.photos.length;
  $('#hud-score').textContent = String(total * 100).padStart(6, '0');
  $('#hud-level').textContent = String(1 + Math.floor(total / 10)).padStart(2, '0');
  $('#hud-me').innerHTML = own ? `${avatar(own, 32)}<span>${esc(own.name)}</span>` : '<span>Press start</span>';
  $('#hud-me').hidden = state.status !== 'ready' || !state.canWrite;
  drawLightbox();
  if ($('#search').open) drawSearch();
}
function wipe() {
  const w = $('#wipe'); w.classList.remove('quick'); void w.offsetWidth; w.classList.add('quick');
}

// ===================== forms =====================
const field = {
  text: (id, label, value = '', max = 40, hint = '') => `<label for="${id}">${label}</label><input id="${id}" name="${id}" maxlength="${max}" value="${esc(value)}" placeholder="${hint}" autocomplete="off">`,
  area: (id, label, value = '', max = 600, hint = '') => `<label for="${id}">${label}</label><textarea id="${id}" name="${id}" rows="5" maxlength="${max}" placeholder="${hint}">${esc(value)}</textarea>`,
  swatches: (id, label, keys, value) => `<fieldset><legend>${label}</legend><div class="swatches">${keys.map(k => `<label title="${k}"><input type="radio" name="${id}" value="${k}" ${k === value ? 'checked' : ''}><span style="background:${COLORS[k]}"></span><i class="sr">${k}</i></label>`).join('')}</div></fieldset>`,
  choice: (id, label, options, value) => `<fieldset><legend>${label}</legend><div class="choices">${Object.entries(options).map(([k, html]) => `<label><input type="radio" name="${id}" value="${k}" ${k === value ? 'checked' : ''}><span>${html}</span></label>`).join('')}</div></fieldset>`,
  select: (id, label, options, value) => `<label for="${id}">${label}</label><select id="${id}" name="${id}">${options.map(([v, t]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`,
};
let current = null;   // { kind, arg, submit }: the open form
function openForm(kind, arg = {}) {
  const spec = forms[kind](arg);
  if (!spec) return;
  current = { kind, arg, submit: spec.submit };
  const d = $('#form');
  d.innerHTML = `<form method="dialog" novalidate><h2 id="form-title">${spec.title}</h2>${spec.body}<p class="form-error" id="form-error" role="alert"></p>
    <div class="row end"><button type="button" class="btn" data-act="close">Cancel</button>${spec.submit ? `<button type="submit" class="btn ${spec.danger ? 'red' : 'gold'}" id="form-submit">${spec.button}</button>` : ''}</div></form>`;
  if (!d.open) d.showModal();
  spec.ready?.(d);
}
const formError = t => { const e = $('#form-error'); if (e) e.textContent = t; };
const guard = (kind, arg) => me() ? openForm(kind, arg) : openForm('join', { next: [kind, arg] });

const forms = {
  join({ next } = {}) {
    const open = state.friends.filter(S.claimable);
    const options = Object.fromEntries([...open.map(f => [f.id, `${sprite(f.character, f.color, 40)}<b>${esc(f.name)}</b>`]), ['new', `${sprite('star', 'gold', 40)}<b>New player</b>`]]);
    return {
      title: 'Who are you?', button: 'Start',
      body: `<p>${open.length ? 'Pick your player, or make a new one.' : 'Make your player to leave notes and add pictures.'}</p>${field.choice('who', 'Player', options, open.length ? '' : 'new')}`,
      async submit(v) {
        if (!v.who) throw 'Pick a player first.';
        if (v.who === 'new') { openForm('friend', { self: true, next }); return false; }
        await S.claim(v.who);
        toast('Player one, ready!');
        if (next) { openForm(...next); return false; }
      },
    };
  },
  friend({ id, self, next }) {
    const f = friend(id) || { character: CHARACTERS[state.friends.length % CHARACTERS.length], color: Object.keys(COLORS)[state.friends.length % 8] };
    return {
      title: id ? 'Edit profile' : self ? 'Make your player' : 'Add a friend', button: id ? 'Save' : 'Add',
      body: field.text('name', 'Name', f.name, 20, 'Nickname welcome') + field.text('bio', 'About', f.bio, 90, 'Best known for')
        + field.choice('character', 'Character', Object.fromEntries(CHARACTERS.map(c => [c, `${sprite(c, 'white', 40)}<i class="sr">${c}</i>`])), f.character)
        + field.swatches('color', 'Colour', Object.keys(COLORS), f.color)
        + (state.assets ? `<label for="photo">Profile picture (optional)</label><input type="file" id="photo" name="photo" accept="image/*">` : ''),
      async submit(v) {
        const name = v.name.trim();
        if (!name) throw 'Add a name first.';
        if (state.friends.some(x => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) throw 'That name is taken. Try a nickname.';
        const data = { name, bio: v.bio.trim(), character: v.character, color: v.color };
        const file = $('#photo')?.files[0];
        let target = id;
        if (id) await S.save('friends', id, data);
        else {
          target = S.newId();
          await S.create('friends', { ...data, photo: '', claim: self ? (state.uid || 'device') : '', addedBy: me()?.id || target }, target);
          if (self) S.local.set('me', target);
        }
        if (file) {
          try { await S.changePhoto({ id: target, photo: f.photo }, file); }
          catch (e) { toast(`${name} is saved, but the picture isn't. ${S.explain(e)}`); if (!next) return; }
        }
        sfx('coin');
        toast(id ? 'Profile saved' : `${name} joined the gallery`);
        if (next) { if (me()) openForm(...next); else pending = next; return !me(); }
      },
    };
  },
  note({ id, to }) {
    const n = state.notes.find(x => x.id === id) || { kind: 'sweet', color: NOTE_COLORS[state.notes.length % 6], style: 'sticky', to };
    return {
      title: id ? 'Edit note' : 'New note', button: id ? 'Save' : 'Stick it up',
      body: field.area('text', 'Your note', n.text, 600, 'Write it like you would say it')
        + field.select('to', 'For', [['', 'Everyone'], ...state.friends.map(f => [f.id, f.name])], n.to || '')
        + field.choice('kind', 'Kind', Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, `${sprite(v[0], v[1], 22)}<b>${v[2]}</b>`])), n.kind)
        + field.choice('style', 'Style', Object.fromEntries(Object.entries(STYLES).map(([k, v]) => [k, `<b>${v}</b>`])), n.style)
        + field.swatches('color', 'Colour', NOTE_COLORS, n.color),
      async submit(v) {
        const text = v.text.trim();
        if (!text) throw 'Write something first.';
        const data = { text, to: v.to, kind: v.kind, style: v.style, color: v.color };
        if (id) await S.save('notes', id, { ...data, edited: Date.now() });
        else await S.create('notes', { ...data, by: me().id, byName: me().name, hearts: {} });
        sfx('coin'); toast(id ? 'Note saved' : 'Note added. +100 points');
      },
    };
  },
  folder({ id }) {
    const f = state.folders.find(x => x.id === id) || { color: 'blue' };
    return {
      title: id ? 'Edit folder' : 'New folder', button: id ? 'Save' : 'Create',
      body: field.text('name', 'Folder name', f.name, 40, 'Beach day') + field.swatches('color', 'Colour', Object.keys(COLORS), f.color),
      async submit(v) {
        const name = v.name.trim();
        if (!name) throw 'Name the folder first.';
        if (id) await S.save('folders', id, { name, color: v.color });
        else location.hash = 'folder-' + await S.create('folders', { name, color: v.color, by: me().id });
        sfx('coin'); toast(id ? 'Folder saved' : 'Folder created');
      },
    };
  },
  upload({ id }) {
    if (!state.assets) return { title: 'Add pictures', body: `<p>${state.assets === undefined ? 'Picture storage is still loading. Try again in a moment.' : "You can't add pictures yet. Ask the gallery's owner to make you an Editor."}</p>` };
    const chosen = [];
    return {
      title: 'Add pictures', button: 'Upload',
      body: `<label class="drop" for="files" id="drop">${sprite('star', 'gold', 36)}<b>Choose pictures</b><small>or drop them here</small></label><input type="file" class="sr" id="files" name="files" accept="image/*" multiple>
        ${field.select('folder', 'Folder', folders().map(f => [f.id, f.name]), id || me().id)}<div id="queue" class="queue"></div>
        <div class="health-bar" id="progress" hidden><div class="health-fill xp" style="width:0"></div></div>`,
      ready(d) {
        const add = files => {
          const good = [...files].filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
          formError(good.length < files.length ? 'Only pictures can go in the gallery.' : '');
          for (const file of good) {
            const key = S.newId(), row = document.createElement('div');
            row.dataset.key = key;
            row.innerHTML = `<img alt=""><input id="cap-${key}" maxlength="140" placeholder="Add a caption" aria-label="Caption"><button type="button" class="btn small" aria-label="Remove this picture">X</button>`;
            row.querySelector('img').src = URL.createObjectURL(file);
            row.querySelector('button').onclick = () => { chosen.splice(chosen.findIndex(c => c.key === key), 1); row.remove(); };
            $('#queue').append(row); chosen.push({ key, file, row });
          }
        };
        $('#files').onchange = e => { add(e.target.files); e.target.value = ''; };
        const drop = $('#drop');
        drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
        drop.ondragleave = () => drop.classList.remove('over');
        drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); add(e.dataTransfer.files); };
      },
      async submit(v) {
        if (!chosen.length) throw 'Choose at least one picture.';
        const total = chosen.length; let done = 0, problem;
        $('#progress').hidden = false;
        for (const item of chosen.slice()) {
          try {
            const asset = await S.upload(item.file);
            await S.create('photos', { asset, caption: item.row.querySelector('input').value.trim(), folder: v.folder, by: me().id, byName: me().name });
            chosen.splice(chosen.indexOf(item), 1); item.row.remove(); done++;
            $('#progress .health-fill').style.width = done / total * 100 + '%';
          } catch (e) { problem = S.explain(e); }
        }
        if (problem) throw `${done ? `${done} of ${total} uploaded. ` : ''}${problem}`;
        sfx('coin'); toast(`${plural(done, 'picture')} added. +${done * 100} points`);
      },
    };
  },
  caption({ id }) {
    const p = state.photos.find(x => x.id === id);
    return p && {
      title: 'Edit picture', button: 'Save',
      body: field.area('caption', 'Caption', p.caption, 140, 'What was happening here?') + field.select('folder', 'Folder', folders().map(f => [f.id, f.name]), p.folder),
      async submit(v) { await S.save('photos', id, { caption: v.caption.trim(), folder: v.folder }); toast('Picture saved'); },
    };
  },
  gallery() {
    return { title: 'Rename gallery', button: 'Save', body: field.text('name', 'Gallery name', S.galleryName(), 28),
      async submit(v) { if (!v.name.trim()) throw 'Add a name first.'; await S.nameGallery(v.name.trim()); toast('Gallery renamed'); } };
  },
  sure({ title, text, button, go }) {
    return go && { title, body: `<p>${text}</p>`, button, danger: true, submit: go };
  },
};
let pending = null;   // a form to open as soon as a new player's profile arrives

document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = current, btn = $('#form-submit');
  if (!form?.submit || btn.disabled) return;
  const values = Object.fromEntries([...new FormData(e.target)].filter(([, v]) => typeof v === 'string'));
  btn.disabled = true; formError('');
  try {
    const keep = await form.submit(values);
    if (keep !== false && current === form) $('#form').close();
  } catch (err) {
    sfx('bump');
    if (current === form) formError(typeof err === 'string' ? err : S.explain(err)); else toast(S.explain(err));
  } finally { btn.disabled = false; }
});
$('#form').addEventListener('close', () => { current = null; });

// ===================== picture preview =====================
let shown = null, strip = [];
function openPhoto(id) {
  const [name, arg] = route();
  strip = (name === 'folder' || name === 'friend' ? inFolder(arg) : state.photos).map(p => p.id);
  if (!strip.includes(id)) strip = state.photos.map(p => p.id);
  shown = id; $('#lightbox').dataset.html = ''; drawLightbox();
  if (!$('#lightbox').open) $('#lightbox').showModal();
}
function drawLightbox() {
  if (!shown) return;
  const d = $('#lightbox'), p = state.photos.find(x => x.id === shown);
  if (!p) return void d.close();
  const html = `<figure><img src="${S.pictureUrl(p.asset)}" alt="${esc(p.caption || 'Picture')}"><figcaption><p>${esc(p.caption) || 'No caption yet'}</p><small>${esc(authorName(p))}, ${day(p.at)}, in ${esc(folderById(p.folder)?.name || 'Gallery')}</small></figcaption></figure>
    <div class="row">${strip.length > 1 ? '<button class="btn" data-act="prev">&lt; Prev</button><button class="btn" data-act="next">Next &gt;</button>' : ''}
    ${may.editItem(p) ? `<button class="btn" data-act="caption" data-id="${esc(p.id)}">Edit</button>` : ''}${may.deleteItem(p) ? `<button class="btn red" data-act="delete-photo" data-id="${esc(p.id)}">Delete</button>` : ''}
    <button class="btn gold" data-act="close">Close</button></div>`;
  if (d.dataset.html !== html) { const a = document.activeElement?.dataset?.act; d.dataset.html = html; d.innerHTML = html; if (a && d.open) d.querySelector(`[data-act="${a}"]`)?.focus(); }
}
function step(n) {
  const live = strip.filter(id => state.photos.some(p => p.id === id));
  if (live.length) { shown = live[(live.indexOf(shown) + n + live.length) % live.length]; drawLightbox(); }
}
$('#lightbox').addEventListener('close', () => { shown = null; });
$('#lightbox').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });

// ===================== search =====================
function drawSearch() {
  const q = $('#search-input').value.trim().toLowerCase(), out = $('#search-results');
  if (!q) { out.innerHTML = '<p>Type a name, a word from a note, or a caption.</p>'; return; }
  const has = (...t) => t.some(x => String(x || '').toLowerCase().includes(q));
  const people = state.friends.filter(f => has(f.name, f.bio)), dirs = folders().filter(f => has(f.name));
  const notes = state.notes.filter(n => has(n.text, authorName(n), friend(n.to)?.name, KINDS[pick(n.kind, KINDS, 'sweet')][2]));
  const pics = state.photos.filter(p => has(p.caption, authorName(p), folderById(p.folder)?.name));
  const group = (title, list, cls, card) => list.length ? `<h3>${title} (${list.length})</h3><div class="${cls}">${list.map(card).join('')}</div>` : '';
  out.innerHTML = group('Friends', people, 'players', friendCard) + group('Folders', dirs, 'folders', folderCard) + group('Pictures', pics, 'photos', photoCard) + group('Notes', notes, 'notes', noteCard) || '<p>Nothing found. Try a shorter word.</p>';
}
$('#search-input').addEventListener('input', drawSearch);

// ===================== buttons =====================
const sure = (title, text, button, go) => openForm('sure', { title, text, button, go });
const actions = {
  me: () => me() ? location.hash = 'friend-' + me().id : openForm('join'),
  note: b => guard('note', { id: b.dataset.id, to: b.dataset.to }),
  folder: b => guard('folder', { id: b.dataset.id }),
  upload: b => guard('upload', { id: b.dataset.id }),
  friend: b => b.dataset.id || me() ? openForm('friend', { id: b.dataset.id }) : openForm('join'),
  caption: b => openForm('caption', { id: b.dataset.id }),
  'rename-gallery': () => openForm('gallery'),
  open: b => openPhoto(b.dataset.id),
  prev: () => step(-1), next: () => step(1),
  kind: b => { filter.kind = b.dataset.id; render(); },
  search: () => { $('#search').showModal(); $('#search-input').select(); drawSearch(); },
  close: b => b.closest('dialog').close(),
  jump: b => { b.classList.add('hop'); sfx('jump'); setTimeout(() => { location.hash = 'friend-' + b.dataset.id; }, 420); },
  async heart(b) {
    if (!me()) return openForm('join');
    const n = state.notes.find(x => x.id === b.dataset.id), on = !(n.hearts?.[me().id] === true);
    sfx('coin');
    try { await S.save('notes', n.id, { hearts: { [me().id]: on } }); } catch (e) { toast(S.explain(e)); }
  },
  'delete-note': b => sure('Delete this note?', "It disappears for everyone and can't be brought back.", 'Delete note', async () => { await S.remove('notes', b.dataset.id); toast('Note deleted'); }),
  'delete-photo': b => sure('Delete this picture?', "It disappears for everyone and can't be brought back.", 'Delete picture', async () => {
    const p = state.photos.find(x => x.id === b.dataset.id); if (p) await S.deletePhoto(p); toast('Picture deleted');
  }),
  'delete-folder': b => {
    const f = state.folders.find(x => x.id === b.dataset.id);
    if (f && !me()) return openForm('join');
    if (f) sure(`Delete ${esc(f.name)}?`, 'The pictures inside are kept. Each one moves to the folder of the friend who uploaded it.', 'Delete folder', async () => { await S.deleteFolder(f); location.hash = 'gallery'; toast('Folder deleted'); });
  },
  'remove-friend': b => {
    const f = friend(b.dataset.id);
    if (f) sure(f.id === me()?.id ? 'Leave the gallery?' : `Remove ${esc(f.name)}?`, 'The profile goes away. Their notes and pictures stay as memories.', 'Remove profile', async () => { await S.removeFriend(f); location.hash = 'friends'; toast(`${f.name} was removed`); });
  },
  sound() { soundOn = !soundOn; S.local.set('sound', soundOn ? '1' : ''); drawSound(); sfx('coin'); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) { if (!['heart', 'jump', 'sound'].includes(b.dataset.act)) sfx('tick'); return void actions[b.dataset.act]?.(b); }
  if (e.target.closest('a[href^="#"]')) { sfx('tick'); $('#search').close(); }
  if (e.target.matches('dialog.lightbox, dialog.search')) e.target.close();
});
document.addEventListener('change', e => { const k = e.target.dataset.change; if (k) { filter[k] = e.target.value; render(); } });
document.addEventListener('keydown', e => { if (e.key === '/' && !e.target.closest('input,textarea,select,dialog')) { e.preventDefault(); actions.search(); } });
addEventListener('hashchange', render);

let toastTimer;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 4500); }

// ===================== sound, clock, particles =====================
let soundOn = S.local.get('sound') === '1', audio;
const TUNES = { tick: [[660, .04]], coin: [[988, .07], [1319, .18]], jump: [[330, .06], [494, .06], [659, .1]], bump: [[140, .12]] };
function sfx(name) {
  if (!soundOn) return;
  try {
    audio ||= new AudioContext(); audio.resume();
    let t = audio.currentTime;
    for (const [hz, len] of TUNES[name]) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'square'; o.frequency.value = hz; g.gain.value = .04;
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t += len);
    }
  } catch { /* no audio here */ }
}
function drawSound() { $('#sound').textContent = soundOn ? 'Sound on' : 'Sound off'; $('#sound').setAttribute('aria-pressed', soundOn); }
function clock() { $('#hud-time').textContent = new Date().toTimeString().slice(0, 5); }
$('#particles').innerHTML = Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${Object.values(COLORS)[i % 8]};animation-duration:${9 + i % 7 * 2}s;animation-delay:${-i * 1.3}s;width:${2 + i % 3 * 2}px;height:${2 + i % 3 * 2}px"></i>`).join('');
$('.hud-lives').innerHTML = sprite('heart', 'red', 16).repeat(3);
drawSound(); clock(); setInterval(clock, 10000);

// ===================== start =====================
// If the page is updated while someone is typing, put their open form back.
let restore = null;
const hot = window.claude?.hot;
hot?.snapshot?.(() => current && current.kind !== 'sure' && current.kind !== 'join'
  ? { kind: current.kind, arg: current.arg, values: Object.fromEntries([...new FormData($('#form form'))].filter(([, v]) => typeof v === 'string')) } : {});
const restored = d => { if (d?.kind && forms[d.kind]) restore = d; };
if (hot?.ready) hot.ready(restored); else restored(hot?.data);

S.onChange(() => {
  render();
  if (state.status !== 'ready' || !me()) return;
  if (pending) { const n = pending; pending = null; openForm(...n); }
  if (restore) {
    const { kind, arg, values } = restore; restore = null; openForm(kind, arg);
    for (const [k, v] of Object.entries(values || {})) for (const el of $('#form').querySelectorAll(`[name="${CSS.escape(k)}"]`)) {
      if (el.type === 'radio') el.checked = el.value === v; else if (el.type !== 'file') el.value = v;
    }
  }
});
render();
S.start();
