'use strict';
let saveSequence=0;
async function saveLocal() {
  const seq=++saveSequence;
  $('#save-status').innerHTML=icon('CloudCheck',17)+'Saving…';
  try{
    await MailStore.save(M.project);
    if(seq===saveSequence)$('#save-status').innerHTML=icon('CloudCheck',17)+'Saved locally';
  }catch(e){
    $('#save-status').innerHTML=icon('CloudOff',17)+'Save project';
    failure(e);
  }
}
function settings(){
  const d=M.project.device,mode=d.mode,phone=mode==='phone';
  const {width,height}=d[mode];
  const sizes=phone?['1080×2340','1080×2204','1080×1920','1170×2532','1440×3200','720×1280']:['1440×900','1920×1080','1366×768','1280×800','2560×1440'];
  const dims=width+'×'+height;
  $('#settings').innerHTML=`<form class="sizes">
    <h2>${icon('ScanLine',19)}Screen size</h2>
    <select aria-label="Size presets" id="preset">${sizes.map(s=>`<option value="${s}" ${s===dims?'selected':''}>${s.replace('×',' × ')}</option>`).join('')}<option value="" ${sizes.includes(dims)?'':'selected'}>Custom size</option></select>
    <label>Width <span><input aria-label="Width" name="wide" type="number" value="${width}" min="1" max="8192" required>px</span></label>
    ${btn('rotate','ArrowRightLeft','Swap width and height','','square',17)}
    <label>Height <span><input aria-label="Height" name="high" type="number" value="${height}" min="1" max="8192" required>px</span></label>
    <button type="submit" class="secondary">Apply size</button>
    <small>${phone?'Phone':'Web'} · PNG</small>
    </form>${phone?`<div class="status-settings"><h2>${icon('Smartphone',18)}Status bar</h2>
    <label><input type="checkbox" id="bar" ${d.bar?'checked':''}>Show bar</label>
    <label><input type="checkbox" id="cutout" ${d.cutout?'checked':''}>Camera cutout</label>
    <label><input type="checkbox" id="live" ${d.live?'checked':''}>Live clock</label>
    <input type="time" aria-label="Phone clock" id="manualTime" value="${d.manualTime}" ${d.live?'disabled':''}>
    </div><div id="battery-settings" class="power-panel" role="group" aria-label="Phone battery"></div>`:''}`;
  BatteryPanel.mount($('#battery-settings'), d, saveLocal);
  const form=$('.sizes'),{wide,high}=form.elements;
  form.onsubmit=e=>{
    e.preventDefault();
    const x=+wide.value,y=+high.value;
    if(x*y>33554432){modal('Image too large','<p>Use up to 33.5 million pixels per screen. Reduce the width or height to continue.</p>');return}
    d[mode]={width:x,height:y};
    settings();previews();saveLocal();toast('Screens set to '+x+' × '+y+' px');
  };
  $('#preset').onchange=e=>{
    if(!e.target.value){wide.focus();wide.select();return}
    [wide.value,high.value]=e.target.value.split('×');form.requestSubmit();
  };
  wide.oninput=high.oninput=()=>$('#preset').value='';
  $('[data-act="rotate"]').onclick=()=>{[wide.value,high.value]=[high.value,wide.value];form.requestSubmit()};
  if(phone){
    for(const id of ['bar','cutout','live','manualTime'])$('#'+id).onchange=e=>{
      if(id==='manualTime'&&!e.target.value){e.target.value=d.manualTime;return}
      d[id]=id==='manualTime'?e.target.value:e.target.checked;
      $('#manualTime').disabled=d.live;
      if(id==='live'&&!d.live)$('#manualTime').value=d.manualTime;
      previews();saveLocal();
    };
    updateClock();
  }
}
function openProject(next,save=true){
  M.project=next;drafts.clear();resetViews();startDraft();settings();previews(0);
  if(save)saveLocal();
}
function projectActions(){
  menu('Project',[
    ['FileDown','Save project file',()=>MailCapture.download(MailStore.toFile(M.project),'Mail-Studio.json')],
    ['FileUp','Open project file',()=>pickFile('.json,application/json',async file=>{
      const next=await MailStore.fromFile(file);
      ask('Open this project?','This replaces the current mailboxes, drafts, profiles and screen settings.','Open project',()=>openProject(next));
    })],
    ['FilePlus2','New blank project',()=>ask('Start a blank project?','Both mailboxes and all drafts will be cleared. Profiles and screen settings will return to their defaults.','Start over',()=>openProject(MailStore.example(true)))],
    ['RotateCcw','Load sample mail',()=>ask('Load sample mail?','Replace the current project and drafts with the six example conversations.','Load sample',()=>openProject(MailStore.example()))],
    ['CircleHelp','How to use Mail Studio',help]
  ]);
}
function help(){
  modal('How to use Mail Studio',`<div class="guide">
    <h3>Two local mailboxes</h3><p>Click From or To to change an account name, address, photo or default signature. The swap button switches the sender. Send adds an email to both previews and never contacts a mail server.</p>
    <h3>Recipients and attachments</h3><p>Click Cc or Bcc, then enter addresses separated by commas. Both previews show Cc. Only the sender’s preview shows Bcc. Expand the arrow beside “to” to check the details. Files accepts any file type up to 25 MB each. Link adds a web or email address with optional display text.</p>
    <h3>Browse and reply</h3><p>Use the back arrow to open the current folder. Select Inbox for received mail or Sent for outgoing mail. Click Reply on either screen to write as that account. The folder lists use the last message’s date. A thread keeps the order you write in.</p>
    <h3>Insert an email</h3><p>Right-click a message or use its three dots. Choose Insert email before or Insert email after. Check From, switch accounts if needed, then adjust the suggested date and time. Insert email places it beside the selected message in both previews.</p>
    <h3>Change a message</h3><p>Click a subject, body or date to edit. Click an author to collapse the message, or the arrow next to the recipient to reveal addresses and time. Use a message’s three dots to delete it on both sides. The toolbar bin moves a conversation to just that account’s Trash.</p>
    <h3>Phone battery</h3><p>Click the battery on either phone to edit it. Type a number from 0 to 100, use the slider or press − and +. The level stays fixed on both phones. Auto drain starts at 67% and drops one point every five minutes until 54%.</p>
    <h3>Save your work</h3><p>Set screen dimensions below the previews. Save screenshot captures that screen at its current scroll position. Use the arrow beside it for a full-length PNG. Expand the messages you want to include first.</p>
    <p>Sent mail and settings save locally when browser storage is available. Project files contain both mailboxes and their attachments. Unsent drafts last until the tab closes or reloads.</p>
    </div>`);
}
function exitLarge(){
  const pane=$('.pane.enlarged');if(!pane)return;
  pane.classList.remove('enlarged');$('.shade').hidden=true;
  document.body.classList.remove('focusing');
  const b=$('[data-act="enlarge"]',pane);
  b.innerHTML=icon('Maximize2',17);b.title='Enlarge preview';b.setAttribute('aria-label',b.title);
  scalePane(pane);
}
function enlarge(i){
  const pane=paneOf(i);
  if(pane.classList.contains('enlarged'))return exitLarge();
  exitLarge();pane.classList.add('enlarged');$('.shade').hidden=false;
  document.body.classList.add('focusing');
  const b=$('[data-act="enlarge"]',pane);
  b.innerHTML=icon('Minimize2',17);b.title='Exit large preview';b.setAttribute('aria-label',b.title);
  scalePane(pane);b.focus({preventScroll:true});
}
function screenshot(i,full=false){return StudioAccess.requireDownload(()=>saveScreenshot(i,full))}
async function saveScreenshot(i,full){
  const pane=paneOf(i),screen=$('.mail-screen',pane),d=M.project.device;
  updateClock();
  const buttons=$$('.export-tools button',pane);
  buttons.forEach(b=>b.disabled=true);
  try{
    const {width,height}=await MailCapture.save(screen,{...d[d.mode],full,filename:`${roles[i]}-${d.mode}-${full?'full-':''}${Date.now()}.png`});
    toast(`Saved ${width} × ${height} PNG`);
  }finally{buttons.forEach(b=>b.disabled=false)}
}
function showSettings(){exitLarge();$('#settings').scrollIntoView({behavior:'smooth',block:'center'});$('.sizes input').focus({preventScroll:true})}
