'use strict';
let views=[];
function resetViews(){
  views=[0,1].map(side=>{
    const first=M.project.threads.find(t=>!t.flags[side].trash);
    const folder=first?.flags[side].archived?'archived':first?.messages.at(-1).from===side?'sent':'inbox';
    return {folder,active:first?.id||'',query:'',details:new Set(first&&side===1?[first.messages[0].id]:[]),collapsed:new Set(),quotes:new Set(),compact:false,drawer:false,position:0};
  });
}
function inFolder(t,i,folder) {
  const f=t.flags[i];
  if(f.trash) return folder==='trash';
  if(folder==='all') return true;
  if(folder==='sent') return t.messages.some(m=>m.from===i);
  if(folder==='inbox') return !f.archived && t.messages.some(m=>m.from!==i);
  return !!f[folder];
}
function listFor(i){
  const {folder,query}=views[i],q=query.trim().toLowerCase();
  const stamp=t=>t.messages.at(-1).date+'T'+t.messages.at(-1).time;
  return M.project.threads.filter(t=>inFolder(t,i,folder)&&(!q||[t.subject,...t.messages.map(m=>{
    const p=M.project.profiles[m.from];
    return [m.body,p.name,p.email,m.date,m.signature?.text,...(m.cc||[]),...(m.from===i?m.bcc||[]:[]),
      ...(m.links||[]).flatMap(link=>[link.label,link.url]),...m.attachments.map(f=>f.name)].join(' ');
  })].join(' ').toLowerCase().includes(q))).sort((a,b)=>stamp(b).localeCompare(stamp(a)));
}
function folderList(i) {
  const {folder}=views[i];
  return Object.entries(folders).map(([key,[text,glyph]])=>{
    const n=M.project.threads.filter(t=>inFolder(t,i,key)&&!t.flags[i].read).length;
    return `<button class="folder-item ${folder===key?'active':''}" data-act="folder" data-value="${key}">${icon(glyph,19)}${text}<b>${n||''}</b></button>`;
  }).join('');
}
function inbox(i,web) {
  const threads=listFor(i), view=views[i];
  const head=web?'':`<div class="list-heading">${esc(view.query?'Search results':folders[view.folder][0])}</div>`;
  if(!threads.length) return head+`<div class="no-letters">${icon(view.query?'Search':'MailOpen',44)}<b>${view.query?'No matching mail':'No conversations here'}</b><button data-act="${view.query?'reset-search':'compose'}">${view.query?'Clear search':'Compose an email'}</button></div>`;
  return head+threads.map(t=>{
    const last=t.messages.at(-1),f=t.flags[i],sent=last.from===i;
    const p=M.project.profiles[sent?1-i:last.from];
    const person=esc((sent?'To: ':'')+p.name);
    const date=new Date(last.date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
    const count=t.messages.length>1?` <small>${t.messages.length}</small>`:'';
    const attr=`data-thread="${t.id}"`;
    const subject=esc(t.subject||'(no subject)');
    const snippet=esc(last.body.replace(/\s+/g,' ').trim()||last.links?.[0]?.label||last.attachments[0]?.name||'Photo');
    const star=btn('star',f.starred?'StarFilled':'Star',f.starred?'Remove star':'Star conversation',attr,'list-star '+(f.starred?'lit':''),web?18:21);
    const clip=t.messages.some(m=>m.attachments.length||m.image)?icon('Paperclip',15):'';
    if(web)return `<div class="web-row ${f.read?'':'unread'}">${star}
      <button data-act="open" ${attr}><b>${person}${count}</b><span><strong>${subject}</strong> <span class="snippet">– ${snippet}</span></span>${clip}<time>${date}</time></button>
      ${btn(f.trash?'restore':'trash',f.trash?'Undo2':'Bin',f.trash?'Restore':'Move to trash',attr,'row-delete',18)}</div>`;
    return `<div class="ph-row ${f.read?'':'unread'}">
      <button data-act="open" ${attr}>${avatar(p,42)}<span class="row-info"><b>${person}${count}</b><strong>${subject}</strong><span class="snippet">${snippet}</span></span><time>${clip} ${date}</time></button>${star}</div>`;
  }).join('');
}
function toolbar(i,web) {
  const t=current(i);
  if(!t) return `<div class="web-tools">${btn('refresh','RefreshCw','Refresh mailbox','','tool',18)}<strong>${folders[views[i].folder][0]}</strong><span class="stretch"></span><span>${listFor(i).length} conversations</span></div>`;
  const f=t.flags[i];
  return `<div class="${web?'web-tools':'ph-tools'}">
    ${btn('back','ArrowLeft','Back to '+folders[views[i].folder][0])}
    ${web?'':'<span class="stretch"></span>'+btn('summary','Magic','Conversation overview')}
    ${f.trash?btn('restore','Undo2','Restore conversation'):btn('archive',f.archived?'ArchiveRestore':'BoxDown',f.archived?'Unarchive':'Archive')}
    ${f.trash?btn('purge','Bin','Delete from both mailboxes'):btn('trash','Bin','Move to trash')}
    ${btn('unread',f.read?'Unread':'MailOpen',f.read?'Mark unread':'Mark read')}
    ${btn('thread-menu','More','Conversation options')}
    ${web?`<span class="stretch"></span>${btn('expand-all','Expand','Expand or collapse messages','','tool',18)}${btn('prev','ChevronLeft','Previous conversation')}${btn('next','ChevronRight','Next conversation')}`:''}</div>`;
}
function searchBar(i,web){
  const p=M.project.profiles[i];
  return `<div class="${web?'web-search':'ph-search'}">
    ${web?btn('search','Search','Search mail'):btn('drawer','Menu','Mail folders')}
    <input type="search" class="mail-search" value="${esc(views[i].query)}" placeholder="${web?'Search mail':'Search in mail'}" aria-label="Search mail" autocomplete="off">
    ${web?btn('folders','SlidersHorizontal','Choose search folder'):`<button class="user-icon" data-act="profile" data-side="${i}" title="Edit account">${avatar(p,31)}</button>`}</div>`;
}
function scrollBody(i,web){
  const t=current(i);
  return `<div class="mail-scroll" tabindex="0" aria-label="${roles[i]} mail"><div class="mail-content">${t?renderThread(t,i,views[i],web?'web':'phone'):inbox(i,web)}
    ${web&&t?`<div class="web-actions"><button data-act="reply">${icon('Reply')}Reply</button><button data-act="forward">${icon('Forward')}Forward</button>${btn('react','Smile','Add a reaction')}</div>`:''}</div></div>`;
}
function phone(i){
  const t=current(i),p=M.project.profiles[i];
  return (M.project.device.bar?statusBarMarkup():'')+(t?toolbar(i,false):searchBar(i,false))+
    `<div class="ph-pane">${scrollBody(i,false)}${t?'':`<button class="ph-compose" data-act="compose">${icon('Pencil',19)}Compose</button>`}</div>
    ${t?`<div class="ph-actions"><button data-act="reply">${icon('Reply',18)}Reply</button><button data-act="forward">${icon('Forward',18)}Forward</button>${btn('react','Smile','Add a reaction')}</div>`:''}
    <div class="ph-nav">${btn('inbox','MailFilled','Open inbox') }${btn('chat-info','MessageSquare','Chat preview') }${btn('meet-info','Video','Meet preview')}</div>
    ${views[i].drawer?`<div class="drawer-scrim" data-act="drawer"></div><aside class="ph-drawer"><div class="drawer-title">Gmail ${btn('drawer','X','Close folders')}</div><button class="drawer-account" data-act="profile" data-side="${i}">${avatar(p,35)}<span>${esc(p.name)}<small>${esc(p.email)}</small></span></button>${folderList(i)}</aside>`:''}`;
}
const gmailMark=`<svg width="34" height="28" viewBox="0 0 36 28" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path fill="#4285F4" d="M1 6v19q0 2 2 2h5V11Z"/><path fill="#34A853" d="M35 6v19q0 2-2 2h-5V11Z"/>
  <path fill="#EA4335" d="M8 3l10 7.5L28 3v9L18 19.5 8 12Z"/><path fill="#FBBC04" d="M28 3l2-1.5q5-2.8 5 4v1.25L28 12Z"/>
  <path fill="#C5221F" d="M8 3 6 1.5q-5-2.8-5 4v1.25L8 12Z"/></svg>`;
function desktop(i){
  const p=M.project.profiles[i];
  return `<div class="web-top"><div class="web-wordmark">${btn('drawer','Menu','Toggle sidebar')}${gmailMark}Gmail</div>${searchBar(i,true)}
    <span class="stretch"></span>${btn('help','CircleHelp','Help')}${btn('settings','Settings','Screen settings')}${btn('summary','Magic','Mailbox overview')}${btn('folders','Grid3x3','Mail folders')}
    <button class="user-icon" data-act="profile" data-side="${i}" title="${esc(p.name+' · '+p.email)}">${avatar(p,36)}</button></div>
    <div class="web-frame">
      <aside class="web-side ${views[i].compact?'compact':''}"><button class="web-compose" data-act="compose">${icon('Pencil',21)}Compose</button>${folderList(i)}</aside>
      <div class="web-main">${toolbar(i,true)}${scrollBody(i,true)}</div>
      <aside class="web-rail">${btn('overview','CalendarDays','Message dates')}${btn('summary','FileText','Overview')}${btn('folders','CircleCheck','Mail folders')}${btn('profile','UserRound','Account','data-side="'+i+'"')}</aside>
    </div>`;
}
function scalePane(pane){
  const shell=$('.viewport-shell',pane),screen=$('.mail-screen',pane);
  if(screen)screen.style.transform='scale('+shell.getBoundingClientRect().width/parseFloat(screen.style.width)+')';
}
const watcher=new ResizeObserver(entries=>entries.forEach(({target})=>scalePane(target.closest('.pane'))));
// This thumb belongs to the workspace. It never enters the screenshot.
function addScrollHandle(shell,scroller){
  const rail=document.createElement('div');
  rail.className='scroll-rail';
  rail.innerHTML='<span></span>';
  shell.append(rail);
  const thumb=rail.firstChild;
  let drag=null;
  function sync(){
    if(!shell.isConnected)return;
    const box=shell.getBoundingClientRect(), area=scroller.getBoundingClientRect();
    const max=scroller.scrollHeight-scroller.clientHeight;
    rail.hidden=max<1;
    if(!max)return;
    const size=Math.min(area.height,Math.max(26,area.height*scroller.clientHeight/scroller.scrollHeight));
    rail.style.top=area.top-box.top+'px';
    rail.style.height=area.height+'px';
    rail.style.right=box.right-area.right+'px';
    thumb.style.height=size+'px';
    thumb.style.top=(area.height-size)*scroller.scrollTop/max+'px';
  }
  rail.onpointerdown=e=>{
    e.preventDefault();
    const delta=rail.clientHeight-thumb.clientHeight;
    if(!delta)return;
    rail.setPointerCapture(e.pointerId);
    drag={start:e.clientY,top:scroller.scrollTop,rate:(scroller.scrollHeight-scroller.clientHeight)/delta};
  };
  rail.onpointermove=e=>{if(drag)scroller.scrollTop=drag.top+(e.clientY-drag.start)*drag.rate};
  rail.onlostpointercapture=()=>drag=null;
  rail.onwheel=e=>{e.preventDefault();scroller.scrollTop+=e.deltaY};
  scroller.addEventListener('scroll',sync,{passive:true});
  const observer=new ResizeObserver(sync);
  observer.observe(shell);observer.observe($('.mail-content',scroller));
  shell.stopWatching=()=>observer.disconnect();
  sync();
}
function paneOf(i){return $('.pane[data-box="'+i+'"]')}
function renderPane(i,position){
  const pane=paneOf(i),view=views[i],d=M.project.device,mode=d.mode,web=mode==='web';
  const {width,height}=d[mode],ratio=width/height;
  const w=Math.max(web?1120:360,(web?520:420)*ratio),h=w/ratio;
  const old=$('.viewport-shell',pane),top=$('.mail-scroll',pane)?.scrollTop||0;
  if(old){watcher.unobserve(old);old.stopWatching?.()}
  const expanded=pane.classList.contains('enlarged');
  pane.style.setProperty('--aspect',ratio);
  pane.innerHTML=`<div class="pane-head">
    <h2><span>${icon(i?'ArrowDownLeft':'ArrowUpRight',16)}</span>${roles[i]}</h2>
    <div class="folder-picker">${icon(folders[view.folder][1],16)}${folders[view.folder][0]}${icon('ChevronDown',14)}
      <select class="folder-select" aria-label="${roles[i]} folder">${view.active?'<option value="show">Open '+folders[view.folder][0]+'</option>':''}${Object.entries(folders).map(([key,[text]])=>`<option value="${key}" ${key===view.folder?'selected':''}>${text}</option>`).join('')}</select>
    </div>
    ${btn('enlarge',expanded?'Minimize2':'Maximize2',expanded?'Exit large preview':'Enlarge preview','','square',17)}
    </div>
    <div class="viewport-shell" style="aspect-ratio:${width}/${height}"><div class="mail-screen ${mode}" style="width:${w}px;height:${h}px">${web?desktop(i):phone(i)}</div></div>
    <div class="export-tools"><button data-act="save">${icon('Download',17)}Save screenshot</button>
    ${btn('save-menu','ChevronDown','More screenshot options','','more-save',18)}</div>
    ${view.active?MailDownloads.controls(i):''}`;
  const shell=$('.viewport-shell',pane);
  watcher.observe(shell);scalePane(pane);
  const scroller=$('.mail-scroll',pane);
  scroller.scrollTop=position==='end'?scroller.scrollHeight:position??top;
  addScrollHandle(shell,scroller);
  updateClock();
}
function previews(position){
  document.body.classList.toggle('desktop-mode',M.project.device.mode==='web');
  $$('[data-act="mode"]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.value===M.project.device.mode));
  for(const i of [0,1])renderPane(i,position);
}
