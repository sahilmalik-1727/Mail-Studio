'use strict';
const $ = (q, el=document)=>el.querySelector(q);
const $$ = (q, el=document)=>Array.from(el.querySelectorAll(q));
const esc = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const img = src=>Object.hasOwn(MailImages,src)?MailImages[src]:/^data:image\/(?:png|jpe?g|webp|gif|avif);base64,/i.test(src)?src:'';
function avatar(profile,size=38) {
  const url=img(profile.photo);
  return `<span class="portrait" style="width:${size}px;height:${size}px;font-size:${size/2}px">${url?`<img alt="" src="${esc(url)}">`:esc(Array.from(profile.name.trim())[0]?.toUpperCase()||'?')}</span>`;
}
const M=window.M={icon,esc,img,avatar,project:null};
const starPath='M12 2 14.95 8.5 22 9.15 16.68 13.9 18.3 21 12 17.3 5.7 21 7.32 13.9 2 9.15 9.05 8.5Z';
const replyPath='<path d="m10 5-6 6 6 6M4 11h10q6 0 6 6v2" stroke-width="2.1" stroke-linejoin="miter" stroke-linecap="butt"/>';
Object.assign(glyphs,{
  Star:`<path stroke-linejoin="miter" stroke-width="1.5" d="${starPath}"/>`,
  StarFilled:`<path stroke="none" fill="currentColor" d="${starPath}"/>`,
  Reply:replyPath, Forward:'<g transform="translate(24 0) scale(-1 1)">'+replyPath+'</g>',
  Smile:'<circle cx="12" cy="12" r="9"/><g fill="currentColor" stroke="none"><circle cx="8.5" cy="9.5" r="1.6"/><circle cx="15.5" cy="9.5" r="1.6"/><path d="M7.4 14Q12 21 16.6 14Z"/></g>',
  More:'<g stroke="none" fill="currentColor"><circle cx="12" cy="5.8" r="2.05"/><circle cx="12" cy="12" r="2.05"/><circle cx="12" cy="18.2" r="2.05"/></g>',
  Unread:'<path d="M21 10v9H3V5h11M3 6l9 6 4.5-3"/><circle cx="19" cy="5.5" r="3.1" stroke="none" fill="currentColor"/>',
  Magic:'<path fill="currentColor" stroke="none" d="M12 1Q15 9 23 12Q15 15 12 23Q9 15 1 12Q9 9 12 1"/>',
  MailFilled:'<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M2 6q0-2 2-2h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2zM4 6v2.1l8 5.2 8-5.2V6l-8 5.1z"/>',
  BoxDown:'<path d="M3 7h18v13H3zM3 7l2-3h14l2 3m-9 3v7m-3.5-3.5L12 17l3.5-3.5"/>',
  Bin:'<path stroke-linecap="butt" d="M4 5h16M9 3.5h6M6 5v15h12V5M10 8v9m4-9v9"/>',
  Print:glyphs.Printer
});
function btn(action,glyph,label,extra='',cls='tool',size=21){
  return `<button type="button" class="${cls}" data-act="${action}" title="${esc(label)}" aria-label="${esc(label)}" ${extra}>${icon(glyph,size)}</button>`;
}
function timeNow(){
  const dt=new Date();
  return {date:[dt.getFullYear(),String(dt.getMonth()+1).padStart(2,'0'),String(dt.getDate()).padStart(2,'0')].join('-'),time:dt.toTimeString().slice(0,5)};
}
function updateClock(){
  const d=M.project.device, [h,m]=(d.live?timeNow().time:d.manualTime).split(':');
  cconst charge = studioBattery(Math.min(67, Math.max(54, 67 - Math.floor((Date.now() - batteryStart) / drainStep))));
  $$('.status-time').forEach(el=>el.textContent=(+h%12||12)+':'+m);
  $$('.battery-number').forEach(el=>{
    el.textContent=charge;
    el.parentNode.style.setProperty('--charge',charge+'%');
    el.parentNode.setAttribute('aria-label',charge+'% battery');
  });
  $$('.camera-hole').forEach(el=>el.hidden=!d.cutout);
  if($('#manualTime')&&d.live) $('#manualTime').value=timeNow().time;
  if($('#charge')) $('#charge').textContent=charge+'%';
}
let noticeTimer;
function toast(message) {
  const node=$('#toast');node.hidden=false;node.textContent=message;
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>node.hidden=true,3600);
}
function failure(e) { console.error(e);toast(e.message||'Please try again.'); }
function modal(title,content,klass=''){
  const dlg=document.createElement('dialog');
  dlg.className='popup '+klass;
  dlg.setAttribute('aria-label',title);
  dlg.innerHTML=`<div class="popup-head"><h2>${esc(title)}</h2>${btn('close','X','Close','','square',18)}</div>${content}`;
  document.body.append(dlg);
  dlg.addEventListener('close',()=>dlg.remove(),{once:true});
  dlg.addEventListener('click',e=>{if(e.target===dlg){
    const b=dlg.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) dlg.close();
  }});
  dlg.showModal();
  return dlg;
}
function ask(title,text,action,fn) {
  const d=modal(title,`<p>${esc(text)}</p><div class="actions"><button class="secondary" data-act="close">Cancel</button><button class="danger">${esc(action)}</button></div>`);
  $('.danger',d).onclick=()=>{d.close();fn();};
}
function menu(title,items){
  const d=modal(title,'<div class="menu">'+items.map(([glyph,text])=>`<button>${icon(glyph,19)}${esc(text)}</button>`).join('')+'</div>','small');
  $$('.menu button',d).forEach((b,i)=>b.onclick=async()=>{d.close();try{await items[i][2]();}catch(e){failure(e)}});
}
function pickFile(accept,callback,multiple=false) {
  const f=document.createElement('input');
  f.type='file'; f.accept=accept; f.multiple=multiple;
  f.onchange=async()=>{if(!f.files.length)return;try{await callback(multiple?Array.from(f.files):f.files[0]);}catch(e){
    if($('dialog[open]'))modal('File error','<p>'+esc(e.message)+'</p>');else failure(e);
  }};
  f.click();
}
const raster='image/jpeg,image/png,image/webp,image/avif,image/gif';
const uid=()=>crypto.randomUUID();
const roles=['Sender','Receiver'];
const folders={inbox:['Inbox','Inbox'],starred:['Starred','Star'],sent:['Sent','SendHorizontal'],archived:['Archived','Archive'],all:['All mail','Mail'],trash:['Trash','Trash2']};
function current(i){return M.project.threads.find(t=>t.id===views[i].active)}
function byId(key){return M.project.threads.find(t=>t.id===key)}
function flags(){return [0,1].map(()=>({read:true,starred:false,archived:false,trash:false}))}
function toggle(set,key){if(set.has(key))set.delete(key);else set.add(key)}
