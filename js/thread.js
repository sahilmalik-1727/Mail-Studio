// Message cards shared by the phone and desktop previews.
(() => {
  'use strict';

  const dayLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
  });
  const shortDay = new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
  });
  function timestamp(message, desktop = false) {
    const day = new Date(message.date + 'T12:00:00Z');
    const [hour, minute] = message.time.split(':');
    const clock = (+hour % 12 || 12) + ':' + minute;
    if (desktop) return dayLabel.format(day) + ', ' + clock + (+hour < 12 ? ' AM' : ' PM');
    return shortDay.format(day) + ', ' + clock + (+hour < 12 ? ' a.m.' : ' p.m.');
  }

  // Only local actions are generated. User-entered URLs have no navigation target.
  function link(label, url) {
    const {esc} = window.M;
    return `<button type="button" class="mt-link" data-act="link" data-url="${esc(url)}" title="${esc(url)}">${esc(label)}</button>`;
  }
  function richText(value) {
    const {esc} = window.M;
    const pattern = /(?:https?:\/\/|www\.)[^\s<>"']+|[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi;
    let output = '', index = 0;
    for (const match of value.matchAll(pattern)) {
      const raw = match[0];
      const url = raw.replace(/[.,;:!?\])}]+$/, '');
      output += esc(value.slice(index, match.index)) + link(url, url) + esc(raw.slice(url.length));
      index = match.index + raw.length;
    }
    return output + esc(value.slice(index));
  }
  function attachedLinks(message) {
    if (!message.links?.length) return '';
    return '<div class="mt-links">' + message.links.map(item =>
      '<div>'+link(item.label, item.url)+'</div>'
    ).join('') + '</div>';
  }

  function signature(message, quoted = false) {
    const {esc, img} = window.M;
    const sig = message.signature;
    if (!sig || !(sig.text || sig.photo || sig.linkText || sig.linkUrl)) return '';
    const photo = sig.photo ? `<img class="mt-sig-image" src="${esc(img(sig.photo))}" alt="">` : '';
    const url = sig.linkUrl || '';
    const cta = url ? link(sig.linkText || url, url) : esc(sig.linkText || '');
    const action = quoted ? '' : ` data-act="edit" data-id="${esc(message.id)}" title="Edit signature"`;
    return `<div class="mt-signature${photo ? ' mt-sig-photo' : ''}"${action}>
      ${photo}<div class="mt-sig-copy">${sig.text ? `<div dir="auto">${richText(sig.text)}</div>` : ''}
      ${cta ? `<div class="mt-sig-link">${cta}</div>` : ''}</div>
    </div>`;
  }

  function quoteBlock(message, context) {
    const {esc, project} = window.M;
    const {messages, view} = context;
    const seen = new Set([message.id]);
    let item = messages.get(message.quote);
    if (!item || seen.has(item.id)) return '';
    const open = view.quotes.has(message.id);
    let html = `<button type="button" class="mt-quote-toggle" data-act="quote" data-id="${esc(message.id)}"
      aria-expanded="${open}">${open ? 'Hide' : 'Show'} quoted text</button>`;
    if (!open) return html;
    // A removed parent simply ends the history. Bound the indentation on small screens.
    let depth = 0;
    while (item && !seen.has(item.id) && depth < 3) {
      seen.add(item.id);
      const author = project.profiles[item.from];
      html += `<blockquote class="mt-quote"><div class="mt-attribution">On ${esc(timestamp(item))}, ${esc(author.name)} &lt;${link(author.email, author.email)}&gt; wrote:</div>
        <div class="mt-copy" dir="auto">${richText(item.body)}</div>${attachedLinks(item)}${signature(item, true)}`;
      item = messages.get(item.quote);
      depth++;
    }
    if (item && !seen.has(item.id)) html += '<div class="mt-earlier">…</div>';
    return html + '</blockquote>'.repeat(depth);
  }

  function address(profile) {
    const {esc} = window.M;
    if (!profile.name || profile.name === profile.email) return esc(profile.email);
    return `<span class="mt-address-name">${esc(profile.name)}</span> <span class="mt-address-dot">•</span> ${esc(profile.email)}`;
  }
  function copies(message, side) {
    const cc=message.cc||[], bcc=message.from===side?message.bcc||[]:[];
    return {cc,bcc};
  }
  function details(message, side) {
    const {project, esc} = window.M;
    const {cc,bcc}=copies(message,side);
    return `<div class="mt-addresses">
      <span>From</span><div>${address(project.profiles[message.from])}</div>
      <span>To</span><div>${address(project.profiles[1 - message.from])}</div>
      ${cc.length?`<span>Cc</span><div>${esc(cc.join(', '))}</div>`:''}
      ${bcc.length?`<span>Bcc</span><div>${esc(bcc.join(', '))}</div>`:''}
      <span>Date</span><div class="mt-address-name">${esc(timestamp(message))}</div>
      <button type="button" class="mt-security" data-act="security" data-id="${esc(message.id)}">View security details</button>
    </div>`;
  }

  function files(message) {
    if (!message.attachments?.length) return '';
    const {esc,icon} = window.M;
    const cards = message.attachments.map((file,index) => {
      const fileSize = file.size < 1024 ? file.size + ' B' : file.size < 1048576
        ? Math.ceil(file.size / 1024) + ' KB' : (file.size / 1048576).toFixed(1) + ' MB';
      return `<button type="button" class="mt-file" data-act="attachment" data-index="${index}" data-id="${esc(message.id)}"
        title="Save ${esc(file.name)}">${icon('File',19)}
        <span><strong>${esc(file.name)}</strong><small>${esc(fileSize)}</small></span>${icon('Download',17)}
      </button>`;
    });
    return '<div class="mt-files">' + cards.join('') + '</div>';
  }

  function reactions(message, side) {
    const {esc, project} = window.M;
    const group = new Map();
    for (const [index, emoji] of (message.reactions || []).entries()) {
      if (!emoji) continue;
      if (!group.has(emoji)) group.set(emoji, []);
      group.get(emoji).push(index);
    }
    if (!group.size) return '';
    const labels = Array.from(group, ([emoji, people]) => {
      const names = people.map(i => i === side ? 'You' : project.profiles[i].name).join(', ');
      return `<button type="button" class="mt-reaction${people.includes(side) ? ' mt-mine' : ''}" title="${esc(names)}"
        data-act="react" data-id="${esc(message.id)}">${esc(emoji)}${people.length > 1 ? ' ' + people.length : ''}</button>`;
    });
    return '<div class="mt-reactions">' + labels.join('') + '</div>';
  }

  function card(message, context) {
    const {esc, project, icon, avatar, img} = window.M;
    const {side, view, desktop} = context;
    const who = project.profiles[message.from];
    const target = project.profiles[1 - message.from];
    const recipient = message.from === side ? target.name || target.email : 'me';
    const {cc,bcc}=copies(message,side);
    const extra=[...cc,...bcc].map(entry=>entry.split(/[<@]/)[0].trim().replace(/^"|"$/g,''));
    const shortName = [desktop ? recipient : recipient.trim().split(/\s+/)[0],...extra].join(', ');
    const name = esc(who.name || who.email);
    const expanded = !view.collapsed.has(message.id);
    const showInfo = view.details.has(message.id);
    const id = esc(message.id);
    const date = esc(desktop ? timestamp(message, true) : message.date);
    const picture = `<button class="mt-avatar" type="button" title="Edit ${name}’s profile" aria-label="Edit ${name}’s profile"
      data-act="profile" data-side="${message.from}">${avatar(who, desktop ? 40 : 42)}</button>`;
    const title = `<button type="button" class="mt-byline" data-act="collapse" data-id="${id}" aria-expanded="${expanded}"
      title="${expanded ? 'Collapse' : 'Expand'} message from ${name}"><span class="mt-name">${name}</span>` +
      (desktop ? `<span class="mt-email">&lt;${esc(who.email)}&gt;</span>` : '') + '</button>';
    const dateButton = `<button type="button" class="mt-date" title="Edit message and timestamp" data-act="edit" data-id="${id}">${date}</button>`;
    const start = `<article class="mt-message${expanded ? '' : ' mt-collapsed'}" data-message="${id}">`;
    if (!expanded) {
      const snippet = message.body.trim().replace(/\s+/g,' ').slice(0,190) ||
        (message.image ? 'Photo' : message.links?.[0]?.label || message.attachments?.[0]?.name || 'View message');
      return `${start}<div class="mt-heading">${picture}
        <div class="mt-compact"><div class="mt-row">${title}${dateButton}</div>
          <button type="button" class="mt-snippet" aria-expanded="false" data-act="collapse" data-id="${id}">${esc(snippet)}</button>
        </div></div></article>`;
    }
    const controls = [['react','Smile','Add a reaction'], ['reply','Reply','Reply'], ['message-menu','More','More options']]
      .map(([act, glyph, label]) => `<button type="button" class="mt-control" data-act="${act}" data-id="${id}"
        title="${label}" aria-label="${label}">${icon(glyph, desktop ? 19 : 21)}</button>`).join('');
    const photo = message.image ? `<button class="mt-photo" type="button" data-act="image" data-id="${id}"
      aria-label="Open message image"><img alt="Message image" src="${esc(img(message.image))}"></button>` : '';
    return `${start}<div class="mt-heading">
      ${picture}
      <div class="mt-compact">
        <div class="mt-row">${title}${dateButton}</div>
        <button type="button" class="mt-recipient" data-act="details" data-id="${id}" aria-expanded="${showInfo}"
          title="${showInfo ? 'Hide' : 'Show'} sender and recipient details"><span>to ${esc(shortName)}</span>${icon(showInfo ? 'ChevronUp' : 'ChevronDown', 14)}</button>
      </div>
      <div class="mt-controls">${controls}</div>
    </div>
    <div class="mt-body">
      ${showInfo ? details(message, side) : ''}
      ${message.body ? `<div class="mt-copy" dir="auto" data-act="edit" data-id="${id}" title="Edit message">${richText(message.body)}</div>` : ''}
      ${attachedLinks(message)}${photo}${signature(message)}${files(message)}${reactions(message, side)}
      ${message.quote ? quoteBlock(message, context) : ''}
    </div></article>`;
  }

  window.renderThread = function renderThread(thread, side, view, mode) {
    const {esc, icon} = window.M;
    const flags = thread.flags[side];
    const context = {side, view, desktop: mode === 'web', messages: new Map(thread.messages.map(m => [m.id,m]))};
    const inbox = !flags.archived && thread.messages.some(m => m.from !== side);
    const label = flags.trash ? 'Trash' : inbox ? 'Inbox' : '';
    const badge = label ? ` <span class="mt-badge">${label}</span>` : '';
    const starText = flags.starred ? 'Remove star' : 'Star conversation';
    return `<div class="mt-thread">
      <div class="mt-title">
        <button type="button" class="mt-subject" data-act="edit-subject" title="Edit subject"><bdi>${esc(thread.subject || '(no subject)')}</bdi>${badge}</button>
        <button type="button" class="mt-star" data-act="star" title="${starText}" aria-label="${starText}"
          aria-pressed="${Boolean(flags.starred)}">${icon(flags.starred ? 'StarFilled' : 'Star',22)}</button>
      </div>
      <div class="mt-messages">${thread.messages.map(message => card(message,context)).join('')}</div>
    </div>`;
  };
})();
