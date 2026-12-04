const $=s=>document.querySelector(s);
let fileText='';
let chats=JSON.parse(localStorage.chats||'[]'),cur=null;
const save=()=>localStorage.chats=JSON.stringify(chats);
function newChat(){cur={id:Date.now(),title:'محادثة جديدة',msgs:[]};chats.unshift(cur);save();render()}
function render(){
 $('#list').innerHTML='';chats.forEach(c=>{const li=document.createElement('li');li.textContent=c.title;if(c===cur)li.className='on';li.onclick=()=>{cur=c;render()};$('#list').append(li)});
 $('#msgs').innerHTML='';cur.msgs.forEach(m=>{const d=document.createElement('div');d.className='m '+m.role;
  if(m.img){const i=new Image();i.src=m.img;d.append(i)}else d.textContent=m.content;
  if(m.sources?.length){const s=document.createElement('div');s.innerHTML='<hr>'+m.sources.map((x,i)=>`[${i+1}] <a target=_blank href="${x.url}">${x.title.replace(/</g,'&lt;')}</a>`).join('<br>');d.append(s)}
  $('#msgs').append(d)});$('#msgs').scrollTop=1e9}
async function post(u,b){return (await fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})).json()}
async function send(img){const t=$('#q').value.trim();if(!t)return;$('#q').value='';
 if(!cur.msgs.length)cur.title=t.slice(0,30);cur.msgs.push({role:'user',content:t});render();
 if(img){const r=await post('/api/image',{prompt:t});cur.msgs.push({role:'assistant',img:r.url})}
 else{const r=await post('/api/chat',{messages:cur.msgs.filter(m=>!m.img).map(({role,content})=>({role,content})),useSearch:$('#web').checked,fileText});cur.msgs.push({role:'assistant',content:r.reply||'(خطأ)',sources:r.sources})}
 save();render();const last=cur.msgs.at(-1);if($('#tts').checked&&last.content){const u=new SpeechSynthesisUtterance(last.content);u.lang='ar-EG';speechSynthesis.speak(u)}}
$('#f').onsubmit=e=>{e.preventDefault();send(false)};$('#img').onclick=()=>send(true);$('#new').onclick=newChat;
chats.length?cur=chats[0]:newChat();render();

$('#file').onchange=async e=>{const f=e.target.files[0];if(!f)return;
 const b64=await new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result.split(',')[1]);x.readAsDataURL(f)});
 const r=await post('/api/extract',{name:f.name,data:b64});
 if(r.error){alert(r.error);return}fileText=r.text;$('#fname').textContent='ملف: '+f.name;};
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
$('#mic').onclick=()=>{if(!SR)return alert('المتصفح لا يدعم الإدخال الصوتي، جرب Chrome');
 const r=new SR();r.lang='ar-EG';r.onresult=e=>{$('#q').value=e.results[0][0].transcript;send(false)};r.start()};
