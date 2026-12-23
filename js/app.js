'use strict';
function goFolder(i,key,query=''){
  Object.assign(views[i],{folder:key,active:'',drawer:false,position:0,query});
  renderPane(i,0);
}
function openMail(i,t){
  const v=views[i];if(!t)return;
  if(!v.active)v.position=$('.mail-scroll',paneOf(i)).scrollTop;
  v.active=t.id;v.drawer=false;t.flags[i].read=true;
  renderPane(i,0);saveLocal();
}
function back(i){
  const v=views[i];v.active='';v.drawer=false;renderPane(i,v.position);
}
function removeMsg(t,message){
  const all=!message||t.messages.length===1;
  ask(all?'Delete conversation?':'Delete this email?',all?'This permanently removes the entire conversation from both mailboxes.':'This permanently removes this message and any quotes of it from both mailboxes.','Delete',()=>{
    if(all)M.project.threads=M.project.threads.filter(x=>x!==t);
    else{
      t.messages=t.messages.filter(m=>m!==message);
      for(const m of t.messages)if(m.quote===message.id)m.quote=message.quote;
    }
    for(const v of views)if(all&&v.active===t.id)v.active='';
    for(const d of drafts.values())if(d.thread===t.id&&(all||d.target===message.id))drafts.delete(d.key);
    if(!drafts.has(draft.key))startDraft('new',draft.from);
    previews();saveLocal();toast('Deleted from both mailboxes.');
  });
}
function folderOp(i,t,action){
  if(!t)return;
  const f=t.flags[i];
  if(action==='archive'){f.archived=!f.archived;toast(f.archived?'Archived in this mailbox.':'Removed from archive.')}
  if(action==='trash'||action==='restore'){f.trash=action==='trash';toast(f.trash?'Moved to Trash in this mailbox.':'Conversation restored.')}
  if(action==='unread'){f.read=!f.read;toast(f.read?'Marked as read.':'Marked as unread.')}
  if(action==='star'){f.starred=!f.starred;renderPane(i)}
  else if(views[i].active)back(i);else renderPane(i);
  saveLocal();
}
function openEdit(t,m,field='body'){
  startDraft('edit',m.from,t,m);focusEditor(field);
}
function respond(mode,i,t,m){
  if(!t){toast('Open a conversation to reply.');return}
  startDraft(mode,i,t,m);focusEditor();
  if(mode==='forward')$('#body').setSelectionRange(0,0);
}
function messageMenu(i,t,m){
  if(!m)return;
  menu('Message options',[
    ['Pencil','Edit message and time',()=>openEdit(t,m)],
    ['InsertBefore','Insert email before',()=>respond('before',i,t,m)],
    ['InsertAfter','Insert email after',()=>respond('after',i,t,m)],
    ['Reply','Reply',()=>respond('reply',i,t,m)],['Forward','Forward',()=>respond('forward',i,t,m)],
    ['UserRound','Edit author',()=>editIdentity(m.from)],['Trash2','Delete message on both sides',()=>removeMsg(t,m)]
  ]);
}
function previewLink(url){
  const d=modal('Link preview',`<p class="address">${esc(url)}</p><p>Links stay inside this offline preview.</p>
    <div class="actions"><button class="secondary" data-act="close">Close</button>
      <button class="primary">${icon('Copy',16)}Copy address</button></div>`,'small');
  $('.primary',d).onclick=async()=>{
    try{await navigator.clipboard.writeText(url);d.close();toast('Address copied.')}
    catch{
      const range=document.createRange();range.selectNodeContents($('.address',d));
      getSelection().removeAllRanges();getSelection().addRange(range);
      $('p + p',d).textContent='Use your device’s Copy command on the selected address.';
    }
  };
}
function allMessages(i,t){
  const v=views[i],show=t.messages.some(m=>v.collapsed.has(m.id));
  t.messages.forEach(m=>show?v.collapsed.delete(m.id):v.collapsed.add(m.id));
  renderPane(i,0);
}
function overview(i,t){
  if(!t){
    modal('Mailbox overview',`<p>${esc(M.project.profiles[i].email)}</p>`+Object.entries(folders).map(([k,[name]])=>`<p>${name} · ${M.project.threads.filter(a=>inFolder(a,i,k)).length}</p>`).join(''));return;
  }
  const d=modal(t.subject||'(no subject)',`<div class="overview">${t.messages.map(m=>`<button><b>${esc(M.project.profiles[m.from].name)}</b> · ${m.date} ${m.time}<span>${esc(m.body.slice(0,165)||'Photo or file')}</span></button>`).join('')}</div>`);
  $$('.overview button',d).forEach((b,k)=>b.onclick=()=>{
    d.close();views[i].collapsed.delete(t.messages[k].id);renderPane(i);
    const scroller=$('.mail-scroll',paneOf(i)),card=$$('[data-message]',scroller)[k];
    scroller.scrollTop+=(card.getBoundingClientRect().top-scroller.getBoundingClientRect().top)*scroller.offsetWidth/scroller.getBoundingClientRect().width;
  });
}
function downloadFile(file){
  const raw=atob(file.data.split(',')[1]);
  const arr=Uint8Array.from(raw,c=>c.charCodeAt(0));
  MailCapture.download(new Blob([arr],{type:'application/octet-stream'}),file.name.replace(/[\\/:*?"<>|\u0000-\u001F]/g,'_')||'attachment');
}
function bothClear(){
  ask('Clear both mailboxes?','This deletes every conversation and unsent draft. Your profiles, signatures and screen settings will stay.','Clear mail',()=>{
    M.project.threads=[];openProject(M.project);
    goFolder(0,'inbox');goFolder(1,'inbox');
  });
}
async function action(el){
  const {act,value,side,id,thread,index,url}=el.dataset;
  const i=Number(el.closest('.pane')?.dataset.box??draft.from),v=views[i],t=thread?byId(thread):current(i);
  const m=id?t?.messages.find(item=>item.id===id):t?.messages.at(-1);
  switch(act){
    case 'mode': exitLarge();M.project.device.mode=value;settings();previews(0);saveLocal();break;
    case 'help': help();break;
    case 'project': projectActions();break;
    case 'close': el.closest('dialog').close();break;
    case 'clear': bothClear();break;
    case 'exit': exitLarge();break;
    case 'enlarge': enlarge(i);break;
    case 'settings': showSettings();break;
    case 'save-conversation': await MailDownloads.start(i,value);break;
    case 'save': await screenshot(i);break;
    case 'save-menu': menu(roles[i]+' screenshot',[
      ['ScanLine','Visible screen',()=>screenshot(i)],['ArrowDownToLine',t?'Full conversation':'Full mailbox list',()=>screenshot(i,true)],['Settings','Screen settings',showSettings]]);break;
    case 'profile':editIdentity(Number(side));break;
    case 'signature':editIdentity(draft.from,true);break;
    case 'swap': {
      const d=draft, next=1-d.from;
      if(d.mode==='edit'||inserting(d.mode)){d.from=next;if(inserting(d.mode))d.custom=null;drawEditor();break}
      const key=d.mode+':'+d.target+':'+next;
      const other=drafts.get(key);
      if(other&&(other.changed||other.subject||other.body||other.image||other.attachments.length||other.custom||other.links.length||other.pending)){
        draft=other;
        toast('Opened the other account’s draft. Both drafts are kept.');
      }else{
        drafts.delete(d.key);
        Object.assign(d,{key,from:next,custom:null});
        drafts.set(key,d);
      }
      drawEditor();break;
    }
    case 'compose': startDraft('new',i);focusEditor('subject');break;
    case 'new':startDraft('new',draft.from);break;
    case 'cancel-edit':drafts.delete(draft.key);startDraft('new',draft.from);break;
    case 'discard': {
      const d=draft;
      const discard=()=>{drafts.delete(d.key);startDraft('new',d.from)};
      if(d.body||d.subject||d.image||d.attachments.length||d.links.length||d.cc||d.bcc||d.pending)ask('Discard draft?','Your saved mail will stay unchanged.','Discard',discard);else discard();break;
    }
    case 'copy-field':{
      const next=el.getAttribute('aria-expanded')!=='true'||!!draft[value];
      draft['show_'+value]=next;drawEditor();
      if(next)$('#editor').elements[value].focus();
      break;
    }
    case 'remove-copy':draft[value]='';draft['show_'+value]=false;drawEditor();break;
    case 'attach':chooseAttachment();break;
    case 'insert-link':editLink();break;
    case 'edit-link':editLink(+index);break;
    case 'remove-link':draft.links.splice(+index,1);drawFiles();break;
    case 'insert-image':choosePhoto();break;
    case 'remove-image':draft.image='';drawFiles();break;
    case 'remove-file':draft.attachments.splice(+index,1);drawFiles();break;
    case 'emoji': {
      const field=$('#body'),a=field.selectionStart,b=field.selectionEnd;
      picker(e=>{field.setRangeText(e,a,b,'end');draft.body=field.value;field.focus()});break;
    }
    case 'reply-draft': {
      const conversation=t||current(1-i);
      if(!conversation){toast('Open an email in either preview to reply.');break}
      const last=conversation.messages.at(-1);respond('reply',1-last.from,conversation,last);break;
    }
    case 'edit':openEdit(t,m);break;
    case 'edit-subject':openEdit(t,m,'subject');break;
    case 'reply':case 'forward':respond(act,i,t,m);break;
    case 'react':picker(e=>{m.reactions[i]=e;previews();saveLocal()},true);break;
    case 'details':case 'quote':case 'collapse':
      toggle(v[{details:'details',quote:'quotes',collapse:'collapsed'}[act]],id);renderPane(i);break;
    case 'security':modal('Security details','<p>This simulated message is stored on your device. No email was transmitted and there is no server or delivery record to verify.</p>','small');break;
    case 'link':previewLink(url);break;
    case 'attachment':downloadFile(m.attachments[+index]);break;
    case 'image': {
      const d=modal('Email image',`<img class="large-photo" alt="Email image" src="${img(m.image)}"><div class="actions"><button class="secondary">Edit email</button><button class="primary">Save image</button></div>`,'wide');
      $('.secondary',d).onclick=()=>{d.close();openEdit(t,m)};
      $('.primary',d).onclick=()=>{const data=img(m.image);downloadFile({data,name:'mail-image.'+data.split(/[;/]/)[1]})};break;
    }
    case 'message-menu':messageMenu(i,t,m);break;
    case 'thread-menu':menu('Conversation options',[
      ['Pencil','Edit subject',()=>openEdit(t,m,'subject')],['Expand','Expand or collapse messages',()=>allMessages(i,t)],
      ['SendHorizontal','Forward latest email',()=>respond('forward',i,t,m)],['ArrowDownToLine','Save full conversation',()=>screenshot(i,true)],
      ['Trash2','Delete from both mailboxes',()=>removeMsg(t)]]);break;
    case 'back':back(i);break;
    case 'open':openMail(i,t);break;
    case 'star':case 'archive':case 'unread':case 'trash':case 'restore':folderOp(i,t,act);break;
    case 'purge':removeMsg(t);break;
    case 'expand-all':allMessages(i,t);break;
    case 'inbox':goFolder(i,'inbox');break;
    case 'folder':goFolder(i,value);break;
    case 'refresh':renderPane(i,0);break;
    case 'search':$('.mail-search',paneOf(i)).focus();break;
    case 'reset-search':goFolder(i,v.folder);break;
    case 'folders':menu('Mail folders',Object.entries(folders).map(([key,[text,glyph]])=>[glyph,text,()=>goFolder(i,key)]));break;
    case 'drawer':if(M.project.device.mode==='web')v.compact=!v.compact;else v.drawer=!v.drawer;renderPane(i);break;
    case 'summary':case 'overview':overview(i,t);break;
    case 'chat-info':case 'meet-info':modal(act==='chat-info'?'Chat':'Meet','<p>This prototype simulates email. Chat and video meetings are outside the mailboxes.</p>','small');break;
    case 'prev':case 'next': {
      const list=listFor(i),n=list.indexOf(t)+(act==='prev'?-1:1);
      if(list[n])openMail(i,list[n]);else toast('No more conversations in this direction.');break;
    }
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');
  if(el&&M.project)action(el).catch(failure);
});
document.addEventListener('contextmenu',e=>{
  const card=e.target.closest('.mt-message[data-message]');
  if(!card)return;
  const i=+card.closest('.pane').dataset.box,t=current(i);
  const message=t?.messages.find(m=>m.id===card.dataset.message);
  if(message){e.preventDefault();messageMenu(i,t,message)}
});
document.addEventListener('change',e=>{
  if(e.target.matches('.folder-select')){
    const i=+e.target.closest('.pane').dataset.box;
    goFolder(i,e.target.value==='show'?views[i].folder:e.target.value);
  }
});
document.addEventListener('input',e=>{
  if(!e.target.matches('.mail-search'))return;
  const pane=e.target.closest('.pane'),i=+pane.dataset.box,v=views[i];
  const q=e.target.value,caret=e.target.selectionStart;
  if(v.active){
    goFolder(i,v.folder,q);
    const field=$('.mail-search',pane);field.focus({preventScroll:true});field.setSelectionRange(caret,caret);
  }else{
    v.query=q;$('.mail-content',pane).innerHTML=inbox(i,M.project.device.mode==='web');$('.mail-scroll',pane).scrollTop=0;
    const count=$('.web-tools span:last-child',pane);if(count)count.textContent=listFor(i).length+' conversations';
  }
});
document.addEventListener('keydown',e=>{
  if($('dialog[open]'))return;
  if(e.key==='Escape'){exitLarge();views.forEach((v,i)=>{if(v.drawer){v.drawer=false;renderPane(i)}})}
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&e.target.closest('#editor'))$('#editor').requestSubmit();
});
(async()=>{
  await StudioAccess.ready;
  $$('[data-icon]').forEach(node=>node.outerHTML=icon(node.dataset.icon,18));
  let saved,problem;
  try{saved=await MailStore.load()}catch(e){problem=e}
  openProject(saved||MailStore.example(),!problem);
  if(problem){$('#save-status').textContent='Session only';failure(problem)}
  setInterval(updateClock,1000);
})().catch(failure);
