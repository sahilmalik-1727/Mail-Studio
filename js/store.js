// Offline mailbox projects. This module never connects to an email service.
(() => {
  'use strict';

  function example(blank = false) {
    const profiles = [
      {
        name: 'Alex Morgan', email: 'alex@northline.example', photo: 'avatar0',
        signature: 'Alex Morgan\nCreative Director, Northline', signaturePhoto: 'avatar0',
        linkText: 'View portfolio', linkUrl: 'https://northline.example/work'
      },
      {
        name: 'Maya Rivera', email: 'maya@studioarc.example', photo: 'avatar1',
        signature: 'Maya Rivera\nArt Director, Studio Arc', signaturePhoto: 'avatar1',
        linkText: 'Studio website', linkUrl: 'https://studioarc.example'
      }
    ];

    function message(id, from, date, time, body, quote = '', image = '') {
      const profile = profiles[from];
      return {
        id, from, date, time, body, image, quote, attachments: [], cc: [], bcc: [], links: [], reactions: ['', ''],
        signature: {
          text: profile.signature, photo: profile.signaturePhoto,
          linkText: profile.linkText, linkUrl: profile.linkUrl
        }
      };
    }

    function thread(id, subject, messages, starred = [], unread = []) {
      const flags = [0, 1].map(side => ({
        starred: starred.includes(side), read: !unread.includes(side), archived: false, trash: false
      }));
      return { id, subject, messages, flags };
    }

    const threads = blank ? [] : [
      thread('coast', 'Coastal retreat · Final itinerary', [
        message('c1', 0, '2026-09-03', '16:24',
          'Hi Maya,\n\nLet’s meet at the harbor at 6:30 tomorrow morning. We’ll shoot the boats first, then head up to the village for the terrace shots.\n\nSee you in Manarola!', '', 'coast')
      ]),
      thread('locations', 'Location shortlist', [
        message('l1', 1, '2026-09-01', '09:10',
          'Hi Alex,\n\nI walked the route yesterday. The path by the station has a beautiful view of the village, but there’s hardly any space for the crew.\n\nShould I reserve the terrace above the harbor instead?'),
        message('l2', 0, '2026-09-01', '10:45',
          'Yes, please reserve the terrace. We’ll have room for the wide shots, and we can use the stone steps for portraits.\n\nCould you check when the owner can let us in?', 'l1'),
        message('l3', 1, '2026-09-02', '14:05',
          'We’re all set. The owner will open the terrace at 7:15 on Friday and leave us the key until noon.\n\nI’ve added the directions to the call sheet.', 'l2')
      ], [0, 1]),
      thread('studio', 'Studio call sheet', [
        message('s1', 1, '2026-08-31', '15:30',
          'Hi Alex,\n\nThe studio is booked for Thursday from 2 to 5. I’ll bring the paper backdrops, clips and a box of linen samples.\n\nCould you bring the tripod with the overhead arm?')
      ], [], [0]),
      thread('lighting', 'Lighting tests', [
        message('light1', 0, '2026-08-29', '11:12',
          'Hi Maya,\n\nThe softbox worked best for the close-ups. The blue glass picked up a reflection from the window, so I’ll pack a black flag for the next round.\n\nLet me know if there’s another setup you’d like to try.')
      ], [1], [1]),
      thread('wardrobe', 'Wardrobe notes', [
        message('w1', 1, '2026-08-26', '17:40',
          'Hi Alex,\n\nI’ve narrowed the palette to chalk, terracotta and deep blue. The stylist can bring a second cream jacket in case the wind picks up.\n\nI’ll send the full list after our fitting.')
      ]),
      thread('travel', 'Travel receipts', [
        message('t1', 0, '2026-08-24', '08:55',
          'Morning Maya,\n\nI’ve put the train and hotel receipts in our project folder. Please add your ferry tickets when you get a moment so I can close out the travel budget.\n\nThanks for organizing the route.')
      ])
    ];
    return {
      version: 'mail-1', profiles, threads,
      device: {
        mode: 'phone', phone: { width: 1080, height: 2340 }, web: { width: 1440, height: 900 },
        live: true, manualTime: '12:18', cutout: true, bar: true, battery: 67, batteryStarted: 0
      }
    };
  }

  function check(ok, field) {
    if (!ok) throw new Error('Invalid ' + field + ' in this Mail Studio project.');
  }

  function text(value, field) {
    check(typeof value === 'string', field);
    return value;
  }

  function bool(value, field) {
    check(typeof value === 'boolean', field);
    return value;
  }

  function pair(value, read, field) {
    check(Array.isArray(value) && value.length === 2, field);
    return value.map(read);
  }

  function id(value, existing) {
    check(typeof value === 'string' && /^[a-zA-Z0-9_-]+$/.test(value), 'identifier');
    if (existing) {
      check(!existing.has(value), 'duplicate identifier');
      existing.add(value);
    }
    return value;
  }

  function date(value) {
    check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), 'date');
    const day = new Date(value + 'T00:00:00Z');
    check(day.getUTCFullYear() > 0 && day.toISOString().startsWith(value), 'date');
    return value;
  }

  function time(value) {
    check(typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value), 'time');
    return value;
  }

  function link(value) {
    const url = text(value, 'signature link').trim();
    if (!url) return '';
    // Never accept executable schemes, even if a project was edited by hand.
    const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(url);
    check(!hasScheme || /^(https?:\/\/|mailto:)/i.test(url), 'signature link');
    check(!/[\u0000-\u001f]/.test(url), 'signature link');
    return url;
  }

  // A recipient can be an address or a display name followed by <address>.
  // Keep quoted names intact when a list is pasted into a copy field.
  function parseRecipients(value) {
    const source = text(value, 'address list');
    const entries = [];
    let start = 0, quoted = false;
    for (let i = 0; i <= source.length; i++) {
      const c = source[i];
      if (c === '"' && source[i - 1] !== '\\') quoted = !quoted;
      if (i !== source.length && (quoted || !/[,;\n]/.test(c))) continue;
      const entry = source.slice(start, i).trim();
      start = i + 1;
      if (!entry) continue;
      const parts = /^(?:([^<>\r\n]+?)\s*<([^<>]+)>|([^<>]+))$/.exec(entry);
      const address = parts && (parts[2] || parts[3]);
      if (quoted || !address || !/^[^\s,;@"<>]+@[^\s,;@"<>]+$/.test(address) || /[\u0000-\u001f]/.test(entry)) {
        throw new Error('Use email addresses separated by commas. You can include a name before <address>.');
      }
      entries.push(entry);
    }
    return entries;
  }
  function recipients(list = []) {
    check(Array.isArray(list) && list.every(x => typeof x === 'string'), 'address list');
    return parseRecipients(list.join(', '));
  }
  function messageLink(value) {
    const address = text(value?.url, 'link address').trim();
    const label = text(value.label, 'link label').trim();
    if (!address || /[\s\\]/.test(address)) throw new Error('Enter a web or email address without spaces.');
    let url = address;
    const mail = /^[^\s<>@:\/]+@[^\s<>@]+$/.test(address);
    if (mail) url = 'mailto:' + url;
    else if (!/^[a-z][a-z\d+.-]*:/i.test(url)) url = 'https://' + url;
    let parsed;
    try { parsed = new URL(url); } catch { /* check below */ }
    if (!parsed || !(/^(?:https?:\/\/)/i.test(url) && parsed.hostname && !parsed.username && !parsed.password ||
          parsed.protocol === 'mailto:' && /^[^@]+@[^@]+$/.test(parsed.pathname))) {
      throw new Error('Use a web address beginning with https:// or a valid email address.');
    }
    return { label: label || address, url };
  }

  function fileData(value, raster) {
    const type = raster ? 'image' : 'attachment';
    const header = typeof value === 'string' &&
      /^data:([a-z0-9.+_-]+\/[a-z0-9.+_-]+)?;base64,/i.exec(value);
    check(header, type);
    const data = value.slice(header[0].length);
    const length = data.length - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
    check(data.length % 4 === 0 && !/[^a-z0-9+/]/i.test(data.slice(0, length)), type);
    if (raster) {
      // Avatars and inline pictures are raster images only. No remote fetches or SVG.
      check(length >= 16 && /^image\/(jpe?g|png|gif|webp|avif)$/i.test(header[1]), type);
      const bytes = atob(data.slice(0, 16));
      check(bytes.startsWith('\x89PNG\r\n\x1a\n') || bytes.startsWith('\xff\xd8\xff')
        || bytes.startsWith('GIF8') || (bytes.startsWith('RIFF') && bytes.endsWith('WEBP'))
        || bytes.endsWith('ftypavif') || bytes.endsWith('ftypavis'), type);
    }
    return value;
  }

  function photo(value) {
    return ['', 'avatar0', 'avatar1'].includes(value) ? value : fileData(value, true);
  }

  function attachment(value) {
    check(value && Number.isSafeInteger(value.size) && value.size >= 0, 'attachment size');
    return {
      name: text(value.name, 'attachment name'),
      data: fileData(value.data, false),
      size: value.size
    };
  }

  function profile(value) {
    const name = text(value?.name, 'name');
    const email = text(value.email, 'email address');
    check(name.trim() && /^[^\s@]+@[^\s@]+$/.test(email), 'profile');
    return {
      name, email, photo: photo(value.photo), signature: text(value.signature, 'signature'),
      signaturePhoto: photo(value.signaturePhoto),
      linkText: text(value.linkText, 'signature label'), linkUrl: link(value.linkUrl)
    };
  }

  function signature(value) {
    if (value == null) return null;
    return {
      text: text(value.text, 'signature'), photo: photo(value.photo),
      linkText: text(value.linkText, 'signature label'), linkUrl: link(value.linkUrl)
    };
  }

  function flags(value) {
    return {
      starred: bool(value?.starred, 'star'), read: bool(value.read, 'read state'),
      archived: bool(value.archived, 'archive state'), trash: bool(value.trash, 'trash state')
    };
  }

  function size(value) {
    const valid = n => Number.isInteger(n) && n >= 1 && n <= 8192;
    check(valid(value?.width) && valid(value.height) && value.width * value.height <= 33554432, 'screen size');
    return { width: value.width, height: value.height };
  }

  function device(value) {
    check(value?.mode === 'phone' || value?.mode === 'web', 'display mode');
    const {battery = 67, batteryStarted = 0} = value;
    check(Number.isInteger(battery) && battery >= 0 && battery <= 100, 'battery percentage');
    check(Number.isSafeInteger(batteryStarted) && batteryStarted >= 0, 'battery clock');
    return {
      battery, batteryStarted, mode: value.mode, phone: size(value.phone), web: size(value.web), live: bool(value.live, 'clock setting'),
      manualTime: time(value.manualTime), cutout: bool(value.cutout, 'camera setting'), bar: bool(value.bar, 'status bar')
    };
  }

  // Keep only recognized fields, constructing fresh objects for every imported record.
  function validate(project) {
    check(project?.version === 'mail-1' && Array.isArray(project.threads), 'file format');
    const threadIds = new Set(), messageIds = new Set();
    function message(item) {
      check(item?.from === 0 || item?.from === 1, 'sender');
      check(Array.isArray(item.attachments), 'attachments');
      check(item.links === undefined || Array.isArray(item.links), 'links');
      return {
        id: id(item.id, messageIds), from: item.from,
        cc: recipients(item.cc), bcc: recipients(item.bcc), links: (item.links || []).map(messageLink),
        date: date(item.date), time: time(item.time), body: text(item.body, 'message body'),
        image: ['', 'coast'].includes(item.image) ? item.image : fileData(item.image, true),
        attachments: item.attachments.map(attachment), signature: signature(item.signature),
        quote: item.quote === '' ? '' : id(item.quote),
        reactions: pair(item.reactions, entry => text(entry, 'reaction'), 'reactions')
      };
    }
    function thread(item) {
      check(Array.isArray(item?.messages) && item.messages.length > 0, 'conversation');
      return {
        id: id(item.id, threadIds), subject: text(item.subject, 'subject'),
        flags: pair(item.flags, flags, 'mailbox states'), messages: item.messages.map(message)
      };
    }
    return {
      version: 'mail-1', profiles: pair(project.profiles, profile, 'profiles'),
      threads: project.threads.map(thread), device: device(project.device)
    };
  }

  const key = 'mail-studio:v1:' + location.pathname;
  const table = 'projects';
  let connection, writer, pending, lastSave = 0;

  function database() {
    if (!connection) {
      connection = new Promise((resolve, reject) => {
        const request = window.indexedDB.open('MailStudio', 1);
        request.onupgradeneeded = () => request.result.createObjectStore(table);
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('Mail Studio storage is busy.'));
        request.onsuccess = () => {
          const db = request.result;
          db.onclose = db.onversionchange = () => {
            connection = null;
            db.close();
          };
          resolve(db);
        };
      });
    }
    return connection;
  }

  async function transact(record) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(table, record ? 'readwrite' : 'readonly');
      const store = tx.objectStore(table);
      const request = record ? store.put(record, key) : store.get(key);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  // Browsers that restrict IndexedDB on a file URL may still allow localStorage.
  async function persist(record) {
    try {
      await transact(record);
    } catch {
      try {
        localStorage.setItem(key, JSON.stringify(record));
        return;
      } catch {
        throw new Error('Could not save locally. Save a project file to keep your changes.');
      }
    }
    try { localStorage.removeItem(key); } catch { /* IndexedDB already committed. */ }
  }

  async function flush() {
    try {
      while (pending) {
        const record = pending;
        pending = null;
        try { await persist(record); }
        catch (error) { if (!pending) throw error; }
      }
    } finally {
      writer = null;
    }
  }

  async function save(project) {
    // Capture mutable state now. Coalesce edits while a write is in progress.
    const snapshot = validate(project);
    lastSave = Math.max(Date.now(), lastSave + 1);
    pending = { savedAt: lastSave, project: snapshot };
    if (!writer) writer = flush();
    return writer;
  }

  async function load() {
    if (writer) await writer;
    let record, fallback, unavailable = false;
    try { record = await transact(); } catch { unavailable = true; }
    try { fallback = JSON.parse(localStorage.getItem(key)); }
    catch {
      if (unavailable) throw new Error('Local storage is unavailable. Save a project file to keep your changes.');
    }
    if (fallback && (!record || fallback.savedAt > record.savedAt)) record = fallback;
    if (!record) return null;
    lastSave = Math.max(lastSave, record.savedAt);
    return validate(record.project);
  }

  function toFile(project) {
    return new Blob([JSON.stringify(validate(project))], { type: 'application/json' });
  }

  async function fromFile(file) {
    let raw;
    try { raw = JSON.parse(await file.text()); }
    catch { throw new Error('Could not read this file. Select a Mail Studio JSON project.'); }
    return validate(raw);
  }

  window.MailStore = Object.freeze({ load, save, toFile, fromFile, validate, example, parseRecipients, messageLink });
})();
