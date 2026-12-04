import { escapeHtml, downloadFile } from './utils.js';
import { adminSession, signIn, signOut, isConfigured, monitorSession } from './adminAuth.js';
import { safeImage, productImageFallback, setupProductMedia } from './productMedia.js';
const $=id=>document.getElementById(id), key='annaka.admin.rascunho.v1';
let catalog, eventData, originalCatalog, originalEvent, activeId;
const status=message=>{$('admin-status').textContent=message;};
const clone=o=>JSON.parse(JSON.stringify(o));
const fetchJson=async p=>{const r=await fetch(p,{cache:'no-cache'});if(!r.ok)throw Error(p);return r.json();};
const current=()=>catalog.expositores.find(x=>x.id===activeId);
const label=(name,field,value,type='text')=>`<label>${name}<input class="input" data-field="${field}" type="${type}" ${type==='number'?'min="0" step="0.01"':''} value="${escapeHtml(value??'')}"></label>`;
function save(){try{localStorage.setItem(key,JSON.stringify({catalog,eventData}));status('Rascunho salvo neste navegador. Ainda não publicado.');}catch(e){status('Não foi possível salvar no navegador (limite de armazenamento). Exporte os arquivos para não perder alterações.');}}
function renderProducts(){
 const e=current();if(!e)return;const q=$('product-search').value.toLowerCase();
 $('product-list').innerHTML=e.items.map((p,i)=>({p,i})).filter(({p})=>(p.name+' '+p.cat).toLowerCase().includes(q)).map(({p,i})=>{
 const fallback=productImageFallback(p,e);return `<article class="admin-card" data-index="${i}"><div><img src="${escapeHtml(safeImage(p.image)||fallback)}" data-product-fallback="${fallback}" alt="Prévia do produto"><small>${p.image?'Foto cadastrada':'Ilustração de referência'}</small></div><div>${label('Nome','name',p.name)}${label('Categoria','cat',p.cat)}${label('Preço (R$)','price',p.price,'number')}${label('URL da foto (HTTPS ou caminho local)','image',p.image||'')}<label>Enviar foto (JPEG, PNG ou WebP)<input type="file" accept="image/jpeg,image/png,image/webp" data-upload></label><button type="button" class="btn btn--soft" data-remove-image>Remover foto</button> <button type="button" class="btn btn--danger" data-remove>Excluir produto</button></div></article>`;}).join('')||'<p>Nenhum produto encontrado.</p>';
}
function renderEvents(){
 $('event-name').value=eventData.nome;$('event-description').value=eventData.descricao;
 $('event-list').innerHTML=(eventData.programacao||[]).map((a,i)=>`<article class="admin-card admin-card--event" data-index="${i}">${label('Título','titulo',a.titulo)}${label('Data','data',a.data,'date')}${label('Horário','horario',a.horario)}${label('Categoria','categoria',a.categoria)}${label('Local','local',a.local)}${label('Descrição','descricao',a.descricao)}<button class="btn btn--danger" data-remove>Excluir atração</button></article>`).join('');
}
async function photo(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('Escolha JPEG, PNG ou WebP de até 15 MB.');const bitmap=await createImageBitmap(file);const scale=Math.min(1,800/Math.max(bitmap.width,bitmap.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close();return c.toDataURL('image/jpeg',.75);}
function exportJson(name,data){downloadFile(name,JSON.stringify(data,null,2)+'\n');status('Arquivo exportado. Publique no GitHub para atualizar o site.');}
async function init(){
 try{[originalCatalog,originalEvent]=await Promise.all([fetchJson('./data/expositores.json'),fetchJson('./data/evento.json')]);catalog=clone(originalCatalog);eventData=clone(originalEvent);try{const d=JSON.parse(localStorage.getItem(key));if(d?.catalog?.expositores&&d?.eventData){catalog=d.catalog;eventData=d.eventData;}}catch(e){}
 $('stand').innerHTML=catalog.expositores.map(e=>`<option value="${escapeHtml(e.id)}">${escapeHtml(e.code+' · '+e.name)}</option>`).join('');activeId=$('stand').value;renderProducts();renderEvents();setupProductMedia();$('admin-content').hidden=false;status('Dados carregados. Edições são locais até publicação.');
 }catch(e){status('Não foi possível carregar o catálogo. Recarregue a página.');return;}
 $('stand').onchange=()=>{activeId=$('stand').value;renderProducts();};$('product-search').oninput=renderProducts;
 $('show-products').onclick=()=>{$('products-panel').hidden=false;$('events-panel').hidden=true;};$('show-events').onclick=()=>{$('products-panel').hidden=true;$('events-panel').hidden=false;};
 $('add-product').onclick=()=>{current().items.push({cat:'Cardápio',name:'Novo produto',price:0});$('product-search').value='';renderProducts();};
 $('product-list').addEventListener('change',async e=>{const row=e.target.closest('[data-index]');if(!row)return;const p=current().items[Number(row.dataset.index)];if(e.target.hasAttribute('data-upload')){if(!e.target.files[0])return;try{p.image=await photo(e.target.files[0]);renderProducts();status('Foto preparada. Salve o rascunho ou exporte o catálogo.');}catch(err){status(err.message||'Não foi possível carregar a foto.');}return;}const field=e.target.dataset.field;if(!field)return;const value=e.target.value.trim();if(field==='price'){if(value===''||!Number.isFinite(+value)||+value<0){e.target.value=p.price;status('Preço inválido.');return;}p.price=Math.round(+value*100)/100;}else if(field==='image'){if(value&&!safeImage(value)){status('URL inválida. Use HTTPS ou um caminho de imagem local.');e.target.value=p.image||'';return;}if(value)p.image=value;else delete p.image;renderProducts();}else{if(!value){e.target.value=p[field];return;}p[field]=value;}});
 $('product-list').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=Number(b.closest('[data-index]').dataset.index);if(b.hasAttribute('data-remove')&&confirm('Excluir este produto?'))current().items.splice(i,1);else if(b.hasAttribute('data-remove-image'))delete current().items[i].image;else return;renderProducts();};
 $('add-event').onclick=()=>{(eventData.programacao ||= []).push({id:'atracao-'+Date.now(),titulo:'Nova atração',data:new Date().toISOString().slice(0,10),horario:'14h',categoria:'Atração',local:eventData.local.referencia,descricao:'',icone:'★'});renderEvents();};
 $('event-list').onchange=e=>{const field=e.target.dataset.field;if(field)eventData.programacao[Number(e.target.closest('[data-index]').dataset.index)][field]=e.target.value.trim();};
 $('event-list').onclick=e=>{if(e.target.hasAttribute('data-remove')&&confirm('Excluir esta atração?')){eventData.programacao.splice(Number(e.target.closest('[data-index]').dataset.index),1);renderEvents();}};
 $('event-name').oninput=e=>eventData.nome=e.target.value;$('event-description').oninput=e=>eventData.descricao=e.target.value;
 $('save-draft').onclick=save;$('reset-draft').onclick=()=>{if(confirm('Descartar as alterações locais?')){localStorage.removeItem(key);location.reload();}};
 $('export-products').onclick=()=>{catalog.atualizadoEm=new Date().toISOString().slice(0,10);exportJson('expositores.json',catalog);};$('export-events').onclick=()=>{if(!eventData.nome.trim()||(eventData.programacao||[]).some(a=>!a.titulo||!a.data||!a.horario)){status('Preencha nome do evento e título, data e horário de todas as atrações.');return;}exportJson('evento.json',eventData);};
}
async function start(){
 $('admin-login').hidden=true;$('admin-notice').hidden=false;$('admin-status').hidden=false;
 $('admin-logout').onclick=async()=>{await signOut();location.reload();};
 monitorSession(()=>location.reload());
 await init();
}
async function boot(){
 if(!isConfigured()){$('login-status').textContent='Autenticação ainda não configurada.';$('login-submit').disabled=true;return;}
 if(await adminSession()){await start();return;}
 $('login-form').onsubmit=async e=>{e.preventDefault();$('login-submit').disabled=true;$('login-status').textContent='Validando acesso…';try{await signIn($('login-user').value,$('login-password').value);$('login-password').value='';await start();}catch{$('login-password').value='';$('login-status').textContent='Usuário ou senha inválidos, ou serviço indisponível.';}finally{$('login-submit').disabled=false;}};
}
boot();

