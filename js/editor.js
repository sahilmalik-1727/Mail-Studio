'use strict';
let draft, drafts=new Map();
function defaultSig(i){
  const p=M.project.profiles[i];
  return {text:p.signature,photo:p.signaturePhoto,linkText:p.linkText,linkUrl:p.linkUrl};
}
function startDraft(mode='new',from=0,t=null,message=null){
  if(!t&&mode!=='new'){toast('Open a conversation to reply.');return}
  const chosen=message||t?.messages.at(-1);
  const key=mode+':'+(chosen?.id||'')+':'+(mode==='edit'?'':from);
  if(mode==='edit') from=chosen.from;
  const item={key,mode,from,thread:t?.id||'',subject:t?.subject||'',body:'',image:'',attachments:[],...timeNow(),include:true,custom:null,quote:'',target:chosen?.id||''};
  if(mode==='reply')item.quote=chosen.id;
  if(mode==='edit')Object.assign(item,{...chosen,attachments:[...chosen.attachments],include:!!chosen.signature,custom:chosen.signature&&{...chosen.signature}});
  if(mode==='forward'){
    const sender=M.project.profiles[chosen.from],recipient=M.project.profiles[1-chosen.from];
    item.subject='Fwd: '+t.subject;
    item.image=chosen.image; item.attachments=[...chosen.attachments];
    item.body=`\n\n---------- Forwarded message ---------\nFrom: ${sender.name} <${sender.email}>\nDate: ${chosen.date} ${chosen.time}\nSubject: ${t.subject}\nTo: ${recipient.name} <${recipient.email}>\n\n${chosen.body}${chosen.signature?'\n\n'+chosen.signature.text:''}`;
  }
  draft=drafts.get(key)||item;drafts.set(key,draft);
  drawEditor();
}
function focusEditor(field='body'){
  exitLarge();
  const form=$('#editor');
  if(form.getBoundingClientRect().top<0||form.getBoundingClientRect().bottom>innerHeight) $('.desk').scrollIntoView({block:'start',behavior:'smooth'});
  form.elements.namedItem(field).focus({preventScroll:true});
}
function personRow(i,label){
  const p=M.project.profiles[i];
  return `<button type="button" class="person" data-act="profile" data-side="${i}" title="Edit ${esc(p.name)}">
    <span class="person-label">${label}</span>${avatar(p,35)}
    <span class="person-copy"><strong>${esc(p.name)}</strong><small>${esc(p.email)}</small></span>${icon('Pencil',15)}</button>`;
}
function drawEditor(){
  const d=draft,editing=d.mode==='edit',reply=d.mode==='reply',forward=d.mode==='forward';
  const f=$('#editor');
  f.innerHTML=`<div class="seg compose-mode">
    ${editing||forward?`<span>${icon(editing?'Pencil':'Forward',16)}${editing?'Editing message':'Forwarding message'}</span><button type="button" data-act="cancel-edit">Cancel</button>`:
    `<button type="button" data-act="new" aria-pressed="${!reply}">${icon('Mail',16)}New email</button><button type="button" data-act="reply-draft" aria-pressed="${reply}">${icon('Reply',16)}Reply</button>`}
  </div>
  <div class="people">${personRow(d.from,'From')}${personRow(1-d.from,'To')}${btn('swap','ArrowDownUp','Switch sender and receiver','','swap',14)}</div>
  <div class="pair">
    <label>Date<input name="date" type="date" min="0001-01-01" max="9999-12-31" required value="${esc(d.date)}"></label>
    <label>Time<input name="time" type="time" required value="${esc(d.time)}"></label>
  </div>
  <label>Subject<input name="subject" placeholder="Add a subject" value="${esc(d.subject)}" ${reply?'readonly title="This reply keeps the conversation subject"':''}></label>
  <label for="body">Message</label>
  <div class="writing"><textarea name="body" id="body" placeholder="Write your email…" dir="auto">${esc(d.body)}</textarea>
  <div class="insert">${btn('attach','Paperclip','Attach files','','square',18)}${btn('insert-image','Image','Insert a photo','','square',18)}${btn('emoji','Smile','Insert emoji','','square',18)}
    <span class="stretch"></span>${btn('discard','Trash2','Discard draft','','square',16)}</div>
  </div><div id="file-list"></div>
  <div class="sig-switch"><label><input name="include" type="checkbox" ${d.include?'checked':''}>Include signature</label><button type="button" data-act="signature">${icon('Pencil',14)} Edit signature</button></div>
  <button class="primary send" type="submit">${icon(editing?'Check':'SendHorizontal',18)}${editing?'Save changes':reply?'Send reply':forward?'Forward email':'Send email'}</button>`;
  f.elements.body.value=d.body;
  f.oninput=e=>{const el=e.target;if(el.name){d[el.name]=el.type==='checkbox'?el.checked:el.value;d.changed=true}};
  f.onsubmit=e=>{e.preventDefault();commitEmail()};
  drawFiles();
}
function drawFiles(){
  $('#file-list').innerHTML=(draft.image?`<div class="file-row"><img alt="" src="${img(draft.image)}">Inline image${btn('remove-image','X','Remove image','','square',15)}</div>`:'')+
    draft.attachments.map((file,j)=>`<div class="file-row">${icon('Paperclip',15)}<span>${esc(file.name)}</span>${btn('remove-file','X','Remove file','data-index="'+j+'"','square',15)}</div>`).join('');
}
function commitEmail(){
  const d=draft, editing=d.mode==='edit',reply=d.mode==='reply';
  if(!d.body.trim()&&!d.attachments.length&&!d.image){toast('Write a message or add a file first.');return}
  let t=byId(d.thread);
  const item={from:d.from,body:d.body,attachments:d.attachments,image:d.image,date:d.date,time:d.time,quote:d.quote,signature:d.include?(d.custom||defaultSig(d.from)):null};
  if(editing||reply){
    const original=t?.messages.find(m=>m.id===d.target);
    if(!original){toast('This message was removed. Start a new email.');return}
    if(editing) {Object.assign(original,item);t.subject=d.subject.trim()}
    else t.messages.push({...item,id:uid(),reactions:['','']});
  }else{
    t={id:uid(),subject:d.subject.trim(),messages:[{...item,id:uid(),reactions:['','']}],flags:flags()};
    M.project.threads.unshift(t);
  }
  for(const i of [0,1]){
    const v=views[i],previous=v.active;
    if(!editing){
      Object.assign(t.flags[i],{read:true,archived:false,trash:false});
      Object.assign(v,{active:t.id,drawer:false,folder:d.from===i?'sent':'inbox',position:0,query:''});
    }
    if(v.active===t.id){
      const key=editing?d.target:t.messages.at(-1).id;
      v.collapsed.delete(key);
      if(editing&&d.from===i&&v.folder==='inbox'&&!inFolder(t,i,'inbox'))v.folder='sent';
      if(editing&&v.folder==='sent'&&!inFolder(t,i,'sent'))v.folder='inbox';
      renderPane(i,editing&&previous===t.id?undefined:0);
      if(reply){
        const scroll=$('.mail-scroll',paneOf(i)),card=$$('[data-message]',scroll).at(-1);
        const scale=scroll.getBoundingClientRect().width/scroll.offsetWidth;
        scroll.scrollTop=Math.max(0,(card.getBoundingClientRect().top-scroll.getBoundingClientRect().top)/scale-10);
      }
    }else renderPane(i);
  }
  drafts.delete(d.key);saveLocal();startDraft('new',d.from);
  toast(editing?'Message updated in both mailboxes.':reply?'Reply added to the conversation.':'Email added to both mailboxes.');
}
function fileToData(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('Could not read '+file.name));
    reader.readAsDataURL(file);
  });
}
function chooseAttachment(){
  const target=draft;
  pickFile('',async files=>{
    if(files.some(f=>f.size>25*1024*1024))throw new Error('Choose files up to 25 MB each.');
    for(const file of files)target.attachments.push({name:file.name,size:file.size,data:await fileToData(file)});
    if(draft===target)drawFiles();
  },true);
}
function choosePhoto(){
  const target=draft;
  pickFile(raster,async file=>{
    const image=await cropImage({file,width:1440,aspect:16/9,title:'Frame email image',circle:false});
    if(image){target.image=image;if(target===draft)drawFiles()}
  });
}
function editIdentity(i,signatureOnly=false){
  const p=M.project.profiles[i],s=signatureOnly&&draft.custom?draft.custom:defaultSig(i);
  const pics={portrait:p.photo,signature:s.photo};
  const photoPart=key=>`<div class="edit-picture" data-pic="${key}"></div>`;
  const perMessage=signatureOnly&&draft.mode==='edit';
  const d=modal(signatureOnly?'Edit signature':'Edit '+roles[i].toLowerCase(),`<form class="edit-profile">
    ${signatureOnly?'':`${photoPart('portrait')}<label>Display name<input name="person" value="${esc(p.name)}" required></label><label>Email address<input type="email" name="email" value="${esc(p.email)}" required></label><h3>Signature</h3>`}
    ${photoPart('signature')}
    <button type="button" class="match-photo">Use profile photo for signature</button>
    <label>Signature text<textarea rows="3" name="copy" placeholder="Your name and role">${esc(s.text)}</textarea></label>
    <div class="pair"><label>Link text<input name="linkText" placeholder="Book a call" value="${esc(s.linkText)}"></label>
    <label>Link address<input name="linkUrl" placeholder="https://…" value="${esc(s.linkUrl)}"></label></div>
    ${signatureOnly?`<label class="inline"><input name="asDefault" type="checkbox" ${perMessage?'':'checked'}>Use as ${esc(p.name)}’s default signature</label>`:'<p>Account details appear across both mailboxes. The default signature applies to new messages.</p>'}
    <div class="validation" role="alert"></div><div class="actions"><button type="button" data-act="close" class="secondary">Cancel</button><button class="primary">Save changes</button></div></form>`);
  function photos(){
    $('.match-photo',d).hidden=!pics.portrait||pics.signature===pics.portrait;
    $$('.edit-picture',d).forEach(row=>{
      const key=row.dataset.pic,display={name:p.name,photo:pics[key]},type=key==='portrait'?'profile':'signature';
      row.innerHTML=`<button type="button" class="photo-pick">${avatar(display,51)}${icon('Camera',17)}Upload ${type} photo</button>${pics[key]?`<button type="button" title="Adjust photo" class="adjust square">${icon('Crop',17)}</button><button type="button" title="Remove photo" class="remove square">${icon('X',16)}</button>`:''}`;
      const crop=async file=>{const data=await cropImage({file,title:'Adjust '+type+' photo'});if(data){pics[key]=data;photos()}};
      $('.photo-pick',row).onclick=()=>pickFile(raster,crop);
      if(pics[key]){
        $('.adjust',row).onclick=()=>crop(img(pics[key])).catch(e=>$('.validation',d).textContent=e.message);
        $('.remove',row).onclick=()=>{pics[key]='';photos()};
      }
    });
  }
  photos();
  $('.match-photo',d).onclick=()=>{pics.signature=pics.portrait;photos()};
  if(!signatureOnly){
    const name=$('[name=person]',d),copy=$('[name=copy]',d);
    let previous=name.value;
    name.oninput=()=>{
      const [first,...rest]=copy.value.split('\n');
      if(first===previous)copy.value=[name.value,...rest].join('\n');
      previous=name.value;
    };
  }
  $('form',d).onsubmit=e=>{
    e.preventDefault();
    const f=new FormData(e.target);
    const next={...p};
    if(!signatureOnly){next.name=f.get('person').trim();next.email=f.get('email').trim();next.photo=pics.portrait}
    const sig={text:f.get('copy'),photo:pics.signature,linkText:f.get('linkText').trim(),linkUrl:f.get('linkUrl').trim()};
    if(!next.name){$('.validation',d).textContent='Enter a display name.';return}
    if(/^[a-z][a-z\d+.-]*:/i.test(sig.linkUrl)&&! /^(https?:\/\/|mailto:)/i.test(sig.linkUrl)){$('.validation',d).textContent='Use a web or mailto link.';return}
    const setDefault=!signatureOnly||f.has('asDefault');
    if(setDefault){
      Object.assign(next,{signature:sig.text,signaturePhoto:sig.photo,linkText:sig.linkText,linkUrl:sig.linkUrl});
      Object.assign(p,next);
    }
    if(signatureOnly){draft.custom=setDefault&&!perMessage?null:sig;draft.include=true}
    d.close();drawEditor();previews();saveLocal();
  };
}
const emojis=Array.from('👍❤️😂😮😢🙏🎉🔥👏😊😍💯😄👋👌✨📩✅🌞😉🤝🥳💙😎'.replace('️',''));
function picker(callback,react=false){
  const d=modal(react?'Add a reaction':'Insert emoji',`<div class="emojis">${emojis.map(e=>`<button>${e}</button>`).join('')}</div>${react?'<button class="secondary">Remove reaction</button>':''}`,'small');
  $$('.emojis button, .secondary',d).forEach(b=>b.onclick=()=>{d.close();callback(b.classList.contains('secondary')?'':b.textContent)});
}
