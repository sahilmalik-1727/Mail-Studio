'use strict';
let draft, drafts=new Map();
function defaultSig(i){
  const p=M.project.profiles[i];
  return {text:p.signature,photo:p.signaturePhoto,linkText:p.linkText,linkUrl:p.linkUrl};
}
function inserting(mode){return mode==='before'||mode==='after'}
function insertionTime(t,anchor,mode){
  const at=t.messages.indexOf(anchor)+(mode==='after'?1:0);
  const previous=t.messages[at-1],next=t.messages[at];
  // Use UTC arithmetic on the displayed dates to avoid local clock jumps.
  const stamp=m=>Date.parse(m.date+'T'+m.time+':00Z');
  let when=previous&&next?(stamp(previous)+stamp(next))/2:stamp(anchor)+(previous?60000:-60000);
  if(previous&&next&&stamp(previous)>stamp(next))when=stamp(anchor);
  const date=new Date(when);
  if(date.getUTCFullYear()<1||date.getUTCFullYear()>9999)return {date:anchor.date,time:anchor.time};
  const iso=date.toISOString();
  return {date:iso.slice(0,10),time:iso.slice(11,16)};
}
function startDraft(mode='new',from=0,t=null,message=null){
  if(!t&&mode!=='new'){toast('Open a conversation to reply.');return}
  const chosen=message||t?.messages.at(-1);
  const key=mode+':'+(chosen?.id||'')+':'+(mode==='edit'||inserting(mode)?'':from);
  if(mode==='edit') from=chosen.from;
  const item={key,mode,from,thread:t?.id||'',subject:t?.subject||'',body:'',image:'',attachments:[],cc:'',bcc:'',links:[],...timeNow(),include:true,custom:null,quote:'',target:chosen?.id||''};
  if(mode==='reply')item.quote=chosen.id;
  if(inserting(mode))Object.assign(item,insertionTime(t,chosen,mode));
  if(mode==='edit')Object.assign(item,{...chosen,attachments:[...chosen.attachments],links:[...(chosen.links||[])],
    cc:(chosen.cc||[]).join(', '),bcc:(chosen.bcc||[]).join(', '),include:!!chosen.signature,custom:chosen.signature&&{...chosen.signature}});
  if(mode==='forward'){
    const sender=M.project.profiles[chosen.from],recipient=M.project.profiles[1-chosen.from];
    item.subject='Fwd: '+t.subject;
    item.image=chosen.image; item.attachments=[...chosen.attachments];item.links=[...(chosen.links||[])];
    const cc=chosen.cc?.length?'\nCc: '+chosen.cc.join(', '):'';
    item.body=`\n\n---------- Forwarded message ---------\nFrom: ${sender.name} <${sender.email}>\nDate: ${chosen.date} ${chosen.time}\nSubject: ${t.subject}\nTo: ${recipient.name} <${recipient.email}>${cc}\n\n${chosen.body}${chosen.signature?'\n\n'+chosen.signature.text:''}`;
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
function copyFields(d){
  const names={cc:'Cc',bcc:'Bcc'};
  const visible=k=>Boolean(d[k]||d['show_'+k]);
  return `<div class="copy-fields">
    <div class="copy-head"><span>Additional recipients</span>
      ${Object.keys(names).map(k=>`<button type="button" data-act="copy-field" data-value="${k}" aria-expanded="${visible(k)}" aria-controls="row-${k}">${names[k]}</button>`).join('')}
    </div>
    ${Object.keys(names).map(k=>`<div class="copy-row" id="row-${k}" ${visible(k)?'':'hidden'}>
      <label for="addr-${k}">${names[k]}</label><input id="addr-${k}" type="text" inputmode="email" name="${k}" autocomplete="off" spellcheck="false" value="${esc(d[k])}" placeholder="name@example.com" aria-describedby="copies-hint">
      ${btn('remove-copy','X','Remove '+names[k],'data-value="'+k+'"','square',15)}</div>`).join('')}
    <small id="copies-hint" ${visible('cc')||visible('bcc')?'':'hidden'}>Separate addresses with commas.${visible('bcc')?' Only the sender sees Bcc.':''}</small>
  </div>`;
}
function insertionNote(d){
  const anchor=byId(d.thread)?.messages.find(m=>m.id===d.target);
  return anchor?`<p class="insert-note">${d.mode==='before'?'Before':'After'} <b>${esc(M.project.profiles[anchor.from].name)}</b> · ${esc(anchor.date)} at ${esc(anchor.time)}</p>`:'';
}
function drawEditor(){
  const d=draft,editing=d.mode==='edit',reply=d.mode==='reply',forward=d.mode==='forward';
  const insert=inserting(d.mode),title=editing?'Editing message':forward?'Forwarding message':'Insert email '+d.mode;
  const glyph=editing?'Pencil':forward?'Forward':d.mode==='before'?'InsertBefore':'InsertAfter';
  const f=$('#editor');
  f.innerHTML=`<div class="seg compose-mode">
    ${editing||forward||insert?`<span>${icon(glyph,16)}${title}</span><button type="button" data-act="cancel-edit">Cancel</button>`:
    `<button type="button" data-act="new" aria-pressed="${!reply}">${icon('Mail',16)}New email</button><button type="button" data-act="reply-draft" aria-pressed="${reply}">${icon('Reply',16)}Reply</button>`}
  </div>
  ${insert?insertionNote(d):''}
  <div class="people">${personRow(d.from,'From')}${personRow(1-d.from,'To')}${btn('swap','ArrowDownUp','Switch sender and receiver','','swap',14)}</div>
  ${copyFields(d)}
  <div class="pair">
    <label>Date<input name="date" type="date" min="0001-01-01" max="9999-12-31" required value="${esc(d.date)}"></label>
    <label>Time<input name="time" type="time" required value="${esc(d.time)}"></label>
  </div>
  <label>Subject<input name="subject" placeholder="Add a subject" value="${esc(d.subject)}" ${reply||insert?'readonly title="This email keeps the conversation subject"':''}></label>
  <label for="body">Message</label>
  <div class="writing"><textarea name="body" id="body" placeholder="Write your email…" dir="auto">${esc(d.body)}</textarea>
  <div class="insert"><button type="button" data-act="attach" title="Attach files" class="add-asset">${icon('Paperclip',17)}Files</button>
    <button type="button" data-act="insert-link" title="Add a link" class="add-asset">${icon('Link',17)}Link</button>
    ${btn('insert-image','Image','Insert a photo','','square',18)}${btn('emoji','Smile','Insert emoji','','square',18)}
    <span class="stretch"></span>${btn('discard','Trash2','Discard draft','','square',16)}</div>
  </div><div id="file-list"></div>
  <div class="sig-switch"><label><input name="include" type="checkbox" ${d.include?'checked':''}>Include signature</label><button type="button" data-act="signature">${icon('Pencil',14)} Edit signature</button></div>
  <button class="primary send" type="submit">${icon(editing||insert?'Check':'SendHorizontal',18)}${editing?'Save changes':insert?'Insert email':reply?'Send reply':forward?'Forward email':'Send email'}</button>`;
  f.elements.body.value=d.body;
  f.oninput=e=>{const el=e.target;if(el.name){el.setCustomValidity('');d[el.name]=el.type==='checkbox'?el.checked:el.value;d.changed=true}};
  f.onsubmit=e=>{e.preventDefault();commitEmail()};
  const area=$('.writing',f);
  area.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();area.classList.add('dropping')}};
  area.ondragleave=e=>{if(!area.contains(e.relatedTarget))area.classList.remove('dropping')};
  area.ondrop=e=>{
    area.classList.remove('dropping');
    if(!e.dataTransfer.files.length)return;
    e.preventDefault();addAttachments(d,Array.from(e.dataTransfer.files)).catch(error=>toast(error.message));
  };
  drawFiles();
}
function drawFiles(){
  $('#file-list').innerHTML=(draft.image?`<div class="file-row"><img alt="" src="${img(draft.image)}">Inline image${btn('remove-image','X','Remove image','','square',15)}</div>`:'')+
    draft.links.map((link,j)=>`<div class="file-row">${icon('Link',15)}<button class="edit-link" type="button" data-act="edit-link" data-index="${j}" title="Edit ${esc(link.url)}"><span>${esc(link.label)}</span>${icon('Pencil',13)}</button>${btn('remove-link','X','Remove link','data-index="'+j+'"','square',15)}</div>`).join('')+
    draft.attachments.map((file,j)=>`<div class="file-row">${icon('Paperclip',15)}<span title="${esc(file.name)}">${esc(file.name)}</span>${btn('remove-file','X','Remove file','data-index="'+j+'"','square',15)}</div>`).join('')+
    (draft.pending?'<div class="file-row pending" role="status">Adding files…</div>':'');
  $('#editor .send').disabled=!!draft.pending;
}
function editLink(index){
  const d=draft,existing=d.links[index];
  const box=modal(existing?'Edit link':'Add a link',`<form class="edit-profile">
    <label>Web or email address<input name="address" placeholder="https://example.com" inputmode="url" required value="${esc(existing?.url)}"></label>
    <label>Display text <small>(optional)</small><input name="label" placeholder="View the files" value="${esc(existing?.label)}"></label>
    <p>The link appears below the message. Click it in a preview to view or copy the address.</p>
    <div class="validation" role="alert"></div>
    <div class="actions"><button type="button" class="secondary" data-act="close">Cancel</button><button class="primary">${existing?'Save changes':'Add link'}</button></div></form>`);
  const form=$('form',box);
  form.elements.address.focus();
  form.onsubmit=e=>{
    e.preventDefault();
    try{
      const link=MailStore.messageLink({url:form.elements.address.value,label:form.elements.label.value});
      if(existing)d.links[index]=link;else d.links.push(link);
      d.changed=true;box.close();drawFiles();
    }catch(error){$('.validation',box).textContent=error.message}
  };
}
function commitEmail(){
  const d=draft, editing=d.mode==='edit',reply=d.mode==='reply',insert=inserting(d.mode);
  if(d.pending){toast('Files are still loading.');return}
  if(!d.body.trim()&&!d.attachments.length&&!d.image&&!d.links.length){toast('Write a message or add a file or link first.');return}
  const copies={};
  for(const field of ['cc','bcc']){
    try{copies[field]=MailStore.parseRecipients(d[field])}
    catch(error){
      const el=$('#editor').elements[field];
      el.setCustomValidity(error.message);el.reportValidity();return;
    }
  }
  let t=byId(d.thread);
  const item={id:editing?d.target:uid(),from:d.from,body:d.body,...copies,links:d.links,attachments:d.attachments,image:d.image,date:d.date,time:d.time,quote:d.quote,signature:d.include?(d.custom||defaultSig(d.from)):null};
  if(editing||reply||insert){
    const index=t?.messages.findIndex(m=>m.id===d.target);
    if(!t||index<0){toast('This message was removed. Start a new email.');return}
    const original=t.messages[index];
    if(editing) {Object.assign(original,item);t.subject=d.subject.trim()}
    else{
      const position=insert?index+(d.mode==='after'?1:0):t.messages.length;
      t.messages.splice(position,0,{...item,reactions:['','']});
    }
  }else{
    t={id:uid(),subject:d.subject.trim(),messages:[{...item,reactions:['','']}],flags:flags()};
    M.project.threads.unshift(t);
  }
  for(const i of [0,1]){
    const v=views[i],previous=v.active;
    if(insert){
      const folder=t.flags[i].trash?'trash':t.flags[i].archived?'archived':d.from===i?'sent':'inbox';
      Object.assign(v,{active:t.id,drawer:false,folder:inFolder(t,i,v.folder)?v.folder:folder,position:0,query:''});
    }else if(!editing){
      Object.assign(t.flags[i],{read:true,archived:false,trash:false});
      Object.assign(v,{active:t.id,drawer:false,folder:d.from===i?'sent':'inbox',position:0,query:''});
    }
    if(v.active===t.id){
      v.collapsed.delete(item.id);
      if(copies.cc.length||copies.bcc.length&&d.from===i)v.details.add(item.id);
      if(editing&&d.from===i&&v.folder==='inbox'&&!inFolder(t,i,'inbox'))v.folder='sent';
      if(editing&&v.folder==='sent'&&!inFolder(t,i,'sent'))v.folder='inbox';
      renderPane(i,editing&&previous===t.id?undefined:0);
      if(reply||insert){
        const scroll=$('.mail-scroll',paneOf(i)),card=$('[data-message="'+item.id+'"]',scroll);
        const scale=scroll.getBoundingClientRect().width/scroll.offsetWidth;
        scroll.scrollTop=Math.max(0,(card.getBoundingClientRect().top-scroll.getBoundingClientRect().top)/scale-10);
      }
    }else renderPane(i);
  }
  drafts.delete(d.key);saveLocal();startDraft('new',d.from);
  toast(editing?'Message updated in both mailboxes.':insert?'Email inserted '+d.mode+' the selected message.':reply?'Reply added to the conversation.':'Email added to both mailboxes.');
}
function fileToData(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('Could not read '+file.name));
    // Treat every file as opaque bytes regardless of the system MIME type.
    reader.readAsDataURL(file.slice(0,file.size,'application/octet-stream'));
  });
}
function chooseAttachment(){
  const target=draft;
  pickFile('',files=>addAttachments(target,files),true);
}
async function addAttachments(target,files){
  if(files.some(f=>f.size>25*1024*1024)){toast('Choose files up to 25 MB each.');return}
  target.pending=(target.pending||0)+1;
  if(draft===target)drawFiles();
  try{
    const items=[];
    for(const file of files)items.push({name:file.name,size:file.size,data:await fileToData(file)});
    target.attachments.push(...items);target.changed=true;
  }finally{
    target.pending--;
    if(draft===target)drawFiles();
  }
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
