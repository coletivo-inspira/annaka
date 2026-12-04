import { authConfig as cfg } from './adminAuthConfig.js';
const storageKey='annaka.admin.auth.v1';
const configured=()=>/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.url)&&!!cfg.publishableKey&&/^[a-f0-9-]{36}$/i.test(cfg.adminUserId);
export function isConfigured(){return configured();}
function read(){try{return JSON.parse(sessionStorage.getItem(storageKey));}catch{return null;}}
function clear(){try{sessionStorage.removeItem(storageKey);}catch{}}
async function request(path, {method='GET',token,body}={}) {
 if(!configured())throw Error('Login ainda não configurado. Contate a administração.');
 const r=await fetch(cfg.url+'/auth/v1/'+path,{method,cache:'no-store',headers:{apikey:cfg.publishableKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('Não foi possível validar o acesso.');
 return r.status===204?null:r.json();
}
function allowed(user){return user?.id===cfg.adminUserId&&user.email?.toLowerCase()===cfg.email.toLowerCase();}
export async function signIn(username,password){
 if(username.trim().toLowerCase()!==cfg.username.toLowerCase())throw Error('Usuário ou senha inválidos.');
 const data=await request('token?grant_type=password',{method:'POST',body:{email:cfg.email,password}});
 if(!allowed(data.user)||!data.access_token)throw Error('Acesso não autorizado.');
 sessionStorage.setItem(storageKey,JSON.stringify({token:data.access_token,expires:Date.now()+Number(data.expires_in||3600)*1000}));
 return data.user;
}
export async function adminSession(){
 const s=read();
 if(!configured()||!s?.token||!Number.isFinite(s.expires)||s.expires<=Date.now()){clear();return null;}
 try{const user=await request('user',{token:s.token});if(allowed(user))return user;}catch{}
 clear();return null;
}
export async function signOut(){
 const s=read();clear();if(s?.token)try{await request('logout',{method:'POST',token:s.token});}catch{}
}
export function monitorSession(onExpired){
 let running=false;
 const check=async()=>{if(running)return;running=true;try{if(!await adminSession())onExpired();}finally{running=false;}};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
 window.addEventListener('pageshow',check);
 setInterval(check,60000);
}
