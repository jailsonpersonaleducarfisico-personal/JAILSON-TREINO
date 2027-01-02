/* Jailson Treino v37 — Gestão (Início/Finanças), padrão dos apps de personal,
   com a identidade do Jailson. Dados 100% locais, reaproveitando alunos,
   cobranças, sessões e check-ins já existentes (pacotes.js). Nada é cobrado
   nem enviado sozinho: WhatsApp só abre com texto pronto, no toque dele. */
(function(){
"use strict";
if(typeof document==="undefined")return;
const $=id=>document.getElementById(id);
const escG=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const PK=window.JailsonPK||null;
const CADASTRO_URL="https://jailsonpersonaleducarfisico-personal.github.io/ANAMNESE-JAILSON-PERSONAL/";
const G_KEY="jailsonGestaoV1";
let g={inativos:[],feedbacks:[],mensalidades:{}};
try{const r=JSON.parse(localStorage.getItem(G_KEY)||"null");if(r&&typeof r==="object")g={...g,...r}}catch(e){}
function gSave(){try{localStorage.setItem(G_KEY,JSON.stringify(g))}catch(e){try{toast("⚠️ Memória cheia neste aparelho")}catch(_){}}}
function pk(){return PK?PK.get():{sessions:[],checkins:[],charges:[],appointments:[]}}
function alunos(){return PK?PK.alunos():[]}
function key(n){return PK?PK.key(n):String(n||"").trim().toLowerCase()}
function money(v){return PK?PK.money(v):"R$ "+Number(v||0).toFixed(2).replace(".",",")}
function num(v){return PK?PK.num(v):(parseFloat(String(v||"").replace(",","."))||0)}
function today(){return PK?PK.today():new Date().toISOString().slice(0,10)}
function fmtD(iso){return PK?PK.fmt(iso):iso}
function statusC(c){return PK?PK.status(c):(c.status==="pago"?"pago":"pendente")}
function isAtivo(nome){return !g.inativos.includes(key(nome))}
function diasAtras(iso){const a=new Date(iso+"T12:00:00"),b=new Date(today()+"T12:00:00");return Math.round((b-a)/864e5)}

/* ---------- ponte Android (APK): compartilhar arquivo de verdade ---------- */
if(window.AndroidBridge&&window.AndroidBridge.shareFiles&&!navigator.share){
  const toB64=f=>new Promise((res,rej)=>{const r=new FileReader();
    r.onload=()=>res(String(r.result).split(",")[1]||"");r.onerror=rej;r.readAsDataURL(f)});
  try{Object.defineProperty(navigator,"canShare",{value:d=>!!(d&&(d.files||d.text||d.url))})}catch(e){}
  try{Object.defineProperty(navigator,"share",{value:async d=>{
    const files=[];
    for(const f of (d.files||[]))files.push({name:f.name||"arquivo",type:f.type||"application/octet-stream",b64:await toB64(f)});
    window.AndroidBridge.shareFiles(JSON.stringify({files,text:d.text||"",title:d.title||""}));
  }})}catch(e){}
}

/* ---------- tela 11: Início / Finanças ---------- */
const css=document.createElement("style");
css.textContent=`
.g-tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 14px}
.g-tabs button{min-height:54px;border-radius:14px;border:1px solid #444;background:#1d1d1d;color:#ddd;font-size:17px;font-weight:800;cursor:pointer}
.g-tabs button.on{background:linear-gradient(180deg,#ef233c,#c1121f);color:#fff;border-color:#c1121f}
.g-short{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0}
.g-short button{min-height:74px;border-radius:16px;border:1px solid #3a3a3a;background:#1b1b1b;color:#f5f5f5;font-weight:700;font-size:13px;cursor:pointer;padding:8px 4px}
.g-short button span{display:block;font-size:24px;margin-bottom:4px}
.g-big{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}
.g-big button{min-height:92px;border-radius:18px;border:0;background:linear-gradient(160deg,#ef233c,#9d0208);color:#fff;font-size:18px;font-weight:800;cursor:pointer;padding:14px;text-align:left}
.g-big button small{display:block;font-weight:600;font-size:13px;opacity:.92;margin-top:4px}
.g-alunos{border-radius:18px;padding:16px;margin:10px 0;background:linear-gradient(120deg,#370617,#9d0208);color:#fff}
.g-alunos b{font-size:20px}.g-alunos .row2{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.g-pill{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:5px 12px;font-weight:800;font-size:14px}
.g-ret{background:#141414;border:1px solid #3a3a3a;border-radius:16px;padding:14px;margin:10px 0}
html[data-theme="claro"] .g-tabs button{background:#fff;color:#3f3f46;border-color:#d4d4d8}
html[data-theme="claro"] .g-tabs button.on{background:linear-gradient(180deg,#ef233c,#c1121f);color:#fff}
html[data-theme="claro"] .g-short button{background:#fff;color:#18181b;border-color:#e4e4e7}
html[data-theme="claro"] .g-ret{background:#fff;border-color:#e4e4e7}
html[data-theme="claro"] #gestaoScreen .pk-item,html[data-theme="claro"] #gestaoScreen .pk-stat{background:#fff;border-color:#e4e4e7;color:#18181b}
html[data-theme="claro"] #gestaoScreen .pk-item small,html[data-theme="claro"] #gestaoScreen .pk-stat small{color:#52525b}
html[data-theme="claro"] #gestaoScreen .pk-btns button{background:#f4f4f5;color:#18181b;border-color:#d4d4d8}
html[data-theme="claro"] #gestaoScreen .pk-btns button.green{background:#128c4a;color:#fff;border:0}
html[data-theme="claro"] #gestaoScreen .pk-warn{background:#fff1f2;border-color:#fda4af;color:#881337}
html[data-theme="claro"] #gestaoScreen .pk-good{background:#ecfdf5;border-color:#6ee7b7;color:#065f46}
html[data-theme="claro"] #gestaoScreen .pk-bar{background:#e4e4e7}
`;
document.head.appendChild(css);

const wrap=document.querySelector(".wrap"), ver=wrap.querySelector(".ver");
const sec=document.createElement("section");
sec.className="card screen hidden"; sec.id="gestaoScreen";
sec.innerHTML=`
  <h2>11. 🏠 Início</h2>
  <p class="slogan">Jailson Silva Personal Trainer · Força, segurança e constância. · CREF 8406-G/MA</p>
  <div class="g-tabs" role="tablist">
    <button type="button" id="gTabInicio" class="on">Início</button>
    <button type="button" id="gTabFin">💰 Finanças</button>
  </div>
  <div id="gInicio">
    <div id="gAvisos"></div>
    <div class="g-short">
      <button type="button" data-g="feedbacks"><span>💬</span>Feedbacks</button>
      <button type="button" data-g="atualizacoes"><span>🔄</span>Atualizações</button>
      <button type="button" data-g="avisos"><span>🔔</span>Avisos</button>
      <button type="button" data-g="agenda"><span>🗓️</span>Agenda</button>
    </div>
    <h3>Seus alunos</h3>
    <div class="g-big">
      <button type="button" data-g="adicionar">➕ Adicionar alunos<small>Importar ficha ou preencher</small></button>
      <button type="button" data-g="cadastro">🔗 Link de cadastro<small>Anamnese pro aluno preencher</small></button>
    </div>
    <div class="g-alunos" id="gAlunosResumo"></div>
    <div id="gListaAlunos"></div>
    <div class="g-ret" id="gRetencao"></div>
    <div id="gCadastro" class="hidden">
      <h3>🔗 Link de cadastro do aluno</h3>
      <p class="sub">Mande pro aluno novo: ele preenche a anamnese no celular dele e te devolve a ficha. Sem mensalidade de app.</p>
      <input id="gCadastroUrl" readonly value="${CADASTRO_URL}">
      <div id="gCadastroQr" style="text-align:center;margin:10px 0"></div>
      <div class="pk-btns">
        <button type="button" data-g="copiar-cadastro">📋 Copiar link</button>
        <button type="button" data-g="whats-cadastro" class="green">💬 Enviar no WhatsApp</button>
        <button type="button" data-g="share-cadastro">📲 Compartilhar</button>
      </div>
    </div>
    <div id="gFeedbacks" class="hidden">
      <h3>💬 Feedbacks dos alunos</h3>
      <p class="sub">Registre o que o aluno falou do treino (nota e comentário). Fica salvo só neste aparelho.</p>
      <label>Aluno</label><select id="gFbAluno"></select>
      <div class="row">
        <div><label>Nota (1 a 5)</label><select id="gFbNota"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></div>
        <div><label>Data</label><input id="gFbData" type="date"></div>
      </div>
      <label>Comentário</label><textarea id="gFbTexto" placeholder="Ex.: gostou do treino de pernas, pediu mais mobilidade…"></textarea>
      <button type="button" class="btn red" data-g="salvar-feedback">💾 Salvar feedback</button>
      <button type="button" class="btn dark" data-g="pedir-feedback">💬 Pedir feedback no WhatsApp</button>
      <div id="gFbLista"></div>
    </div>
  </div>
  <div id="gFinancas" class="hidden">
    <h3>💰 Finanças do mês</h3>
    <p class="sub">Mensalidade de cada aluno, vencimento e pago/pendente/atrasado — <b>controle manual</b>, sem cobrança automática. Os valores ficam só neste aparelho.</p>
    <div id="gFinResumo"></div>
    <h3>➕ Mensalidade do aluno</h3>
    <label>Aluno</label><select id="gFinAluno"></select>
    <div class="row">
      <div><label>Valor (R$)</label><input id="gFinValor" inputmode="decimal" placeholder="Ex.: 150,00"></div>
      <div><label>Dia do vencimento</label><input id="gFinDia" inputmode="numeric" placeholder="Ex.: 10"></div>
    </div>
    <button type="button" class="btn red" data-g="salvar-mensalidade">💾 Salvar mensalidade</button>
    <button type="button" class="btn dark" data-g="gerar-mes">🗓️ Gerar cobranças deste mês</button>
    <div id="gMensalidades"></div>
    <h3>Cobranças</h3>
    <div id="gCobrancas"></div>
  </div>`;
wrap.insertBefore(sec,ver);

const steps=document.getElementById("steps");
const btn=document.createElement("button");
btn.type="button"; btn.textContent="11 · 🏠 Início"; btn.dataset.gGo="10";
steps.appendChild(btn);

function showGestao(){
  document.querySelectorAll(".screen").forEach((s,j)=>s.classList.toggle("hidden",j!==10));
  document.querySelectorAll("#steps button").forEach((b,j)=>b.classList.toggle("on",j===10));
  document.getElementById("back").style.visibility="visible";
  document.getElementById("next").textContent="✔ Concluir";
  try{history.replaceState(null,"","#inicio")}catch(e){}
  renderGestao();
  window.scrollTo({top:0,behavior:"smooth"});
}
btn.onclick=showGestao;
/* sair da gestão ao tocar nas etapas 1–10 (handlers originais cuidam do resto) */
document.querySelectorAll("#steps button:not([data-g-go])").forEach(b=>
  b.addEventListener("click",()=>{sec.classList.add("hidden")}));
/* voltar/avançar a partir da gestão */
const backBtn=document.getElementById("back"), nextBtn=document.getElementById("next");
const oldBack=backBtn.onclick, oldNext=nextBtn.onclick;
backBtn.onclick=()=>{ if(!sec.classList.contains("hidden")){
    const b=document.querySelector('#steps button[data-pk-go="9"]'); if(b)b.click();
  } else if(oldBack) oldBack(); };
nextBtn.onclick=()=>{ if(!sec.classList.contains("hidden")){ try{toast("Gestão em dia 💪")}catch(e){} }
  else if(oldNext) oldNext(); };

function tab(fin){
  $("gInicio").classList.toggle("hidden",fin);
  $("gFinancas").classList.toggle("hidden",!fin);
  $("gTabInicio").classList.toggle("on",!fin);
  $("gTabFin").classList.toggle("on",fin);
  renderGestao();
}
$("gTabInicio").onclick=()=>tab(false);
$("gTabFin").onclick=()=>tab(true);

function ultimoRegistro(nome){
  const k=key(nome), datas=[...(pk().sessions||[]),...(pk().checkins||[])]
    .filter(x=>key(x.aluno)===k).map(x=>x.data).filter(Boolean).sort();
  return datas.length?datas[datas.length-1]:"";
}
function avisos(){
  const lista=[];
  (pk().charges||[]).forEach(c=>{const st=statusC(c);
    if(st==="atrasado")lista.push("💸 "+c.aluno+": "+money(c.valor)+" atrasado (venceu "+fmtD(c.vencimento)+")");
    else if(st==="vence-hoje")lista.push("⏰ "+c.aluno+": "+money(c.valor)+" vence hoje");});
  alunos().filter(a=>isAtivo(a.nome)).forEach(a=>{const u=ultimoRegistro(a.nome);
    if(u&&diasAtras(u)>=7)lista.push("👀 "+a.nome+": sem treino/check-in há "+diasAtras(u)+" dias");});
  return lista;
}
function renderGestao(){
  const lista=alunos(), ativos=lista.filter(a=>isAtivo(a.nome)), inativos=lista.filter(a=>!isAtivo(a.nome));
  const av=avisos();
  $("gAvisos").innerHTML=av.length
    ?'<div class="pk-warn"><b>🔔 Avisos ('+av.length+')</b><br>'+av.slice(0,6).map(escG).join("<br>")+"</div>"
    :'<div class="pk-good">🔔 Nenhum aviso agora: sem cobrança atrasada e ninguém sumido há 7+ dias.</div>';
  $("gAlunosResumo").innerHTML="<b>👥 Alunos</b><div class=\"row2\">"+
    '<span class="g-pill">✅ Ativos: '+ativos.length+'</span>'+
    '<span class="g-pill">💤 Inativos: '+inativos.length+'</span></div>';
  $("gListaAlunos").innerHTML=lista.length?lista.map(a=>{
    const u=ultimoRegistro(a.nome), ativo=isAtivo(a.nome);
    return '<div class="pk-item"><b>'+escG(a.nome)+'</b> '+
      '<span class="pk-tag '+(ativo?"pago":"cancelado")+'">'+(ativo?"ativo":"inativo")+"</span>"+
      "<small>"+(u?"Último treino/check-in: "+fmtD(u)+" ("+diasAtras(u)+"d)":"Sem treino/check-in registrado ainda")+
      (g.mensalidades[key(a.nome)]?" · mensalidade "+money(g.mensalidades[key(a.nome)].valor)+" dia "+g.mensalidades[key(a.nome)].dia:"")+"</small>"+
      '<div class="pk-btns"><button type="button" data-g="toggle-ativo" data-nome="'+escG(a.nome)+'">'+
      (ativo?"💤 Marcar inativo":"✅ Reativar")+"</button>"+
      '<button type="button" data-g="whats-aluno" data-nome="'+escG(a.nome)+'">💬 WhatsApp</button></div></div>';
  }).join(""):'<p class="sub">Nenhum aluno ainda. Toque em “Adicionar alunos” ou mande o link de cadastro.</p>';
  /* retenção/engajamento honestos, só com registro real */
  const comRegistro=ativos.filter(a=>ultimoRegistro(a.nome));
  const recentes=comRegistro.filter(a=>diasAtras(ultimoRegistro(a.nome))<=30);
  const sessoes7=(pk().sessions||[]).filter(s=>s.data&&diasAtras(s.data)<=7).length;
  const ret=comRegistro.length?Math.round(recentes.length/comRegistro.length*100):null;
  $("gRetencao").innerHTML="<b>📈 Retenção</b>"+
    (ret===null
      ?'<p class="sub" style="margin:6px 0 0">Ainda sem treino/check-in registrado — a retenção aparece aqui com dados reais, sem número inventado.</p>'
      :'<div class="pk-bar"><i style="width:'+ret+'%"></i></div><b>'+ret+'% DE ENGAJAMENTO</b>'+
       '<p class="sub" style="margin:6px 0 0">'+recentes.length+" de "+comRegistro.length+
       " aluno(s) ativo(s) com registro nos últimos 30 dias · "+sessoes7+" treino(s) registrado(s) nos últimos 7 dias.</p>");
  /* selects */
  ["gFbAluno","gFinAluno"].forEach(id=>{const sel=$(id);if(!sel)return;const atual=sel.value;
    sel.innerHTML=lista.length?lista.map(a=>'<option value="'+escG(a.nome)+'">'+escG(a.nome)+"</option>").join("")
      :'<option value="">Nenhum aluno ainda</option>';
    if(atual&&lista.some(a=>a.nome===atual))sel.value=atual;});
  if(!$("gFbData").value)$("gFbData").value=today();
  $("gFbLista").innerHTML=g.feedbacks.length?[...g.feedbacks].sort((a,b)=>String(b.data).localeCompare(String(a.data))).slice(0,20).map(f=>
    '<div class="pk-item"><b>'+"⭐".repeat(Math.max(1,Math.min(5,+f.nota||5)))+" "+escG(f.aluno)+"</b>"+
    "<small>"+fmtD(f.data)+"</small>"+escG(f.texto)+
    '<div class="pk-btns"><button type="button" data-g="apagar-feedback" data-id="'+f.id+'">🗑️ Apagar</button></div></div>').join("")
    :'<p class="sub">Nenhum feedback registrado ainda.</p>';
  renderFinancas();
}
function renderFinancas(){
  const mes=today().slice(0,7);
  const doMes=(pk().charges||[]).filter(c=>String(c.vencimento||"").slice(0,7)===mes);
  const soma=st=>doMes.filter(c=>statusC(c)===st).reduce((s,c)=>s+num(c.valor),0);
  const recebido=soma("pago"), pendente=soma("pendente")+soma("vence-hoje"), atrasado=soma("atrasado");
  const previsto=recebido+pendente+atrasado;
  $("gFinResumo").innerHTML='<div class="pk-grid">'+
    '<div class="pk-stat"><b>'+money(previsto)+'</b><small>Previsto no mês</small></div>'+
    '<div class="pk-stat"><b>'+money(recebido)+'</b><small>✅ Recebido</small></div>'+
    '<div class="pk-stat"><b>'+money(pendente)+'</b><small>⏳ Pendente</small></div>'+
    '<div class="pk-stat"><b>'+money(atrasado)+'</b><small>💸 Atrasado</small></div></div>'+
    (doMes.length?"":'<p class="sub">Nenhuma cobrança neste mês ainda. Salve a mensalidade e toque em “Gerar cobranças deste mês”.</p>');
  const mens=Object.entries(g.mensalidades);
  $("gMensalidades").innerHTML=mens.length?mens.map(([k,m])=>{
    const a=alunos().find(x=>key(x.nome)===k);
    return '<div class="pk-item"><b>'+escG(a?a.nome:k)+"</b><small>Mensalidade "+money(m.valor)+" · vence dia "+m.dia+"</small>"+
      '<div class="pk-btns"><button type="button" data-g="apagar-mensalidade" data-k="'+escG(k)+'">🗑️ Tirar mensalidade</button></div></div>';
  }).join(""):"";
  const lista=[...(pk().charges||[])].sort((a,b)=>String(a.vencimento).localeCompare(String(b.vencimento)));
  $("gCobrancas").innerHTML=lista.length?lista.slice(0,30).map(c=>{
    const st=statusC(c);
    return '<div class="pk-item"><b>'+escG(c.aluno)+" — "+money(c.valor)+'</b> <span class="pk-tag '+st+'">'+
      ({pago:"pago",pendente:"pendente",atrasado:"atrasado","vence-hoje":"vence hoje"}[st]||st)+"</span>"+
      "<small>Vencimento: "+fmtD(c.vencimento)+(c.obs?" · "+escG(c.obs):"")+
      (st==="pago"&&c.pagoEm?" · pago em "+fmtD(c.pagoEm):"")+"</small>"+
      '<div class="pk-btns">'+(st!=="pago"
        ?'<button type="button" class="green" data-g="cobrar" data-id="'+c.id+'">💬 Cobrar no WhatsApp</button>'+
         '<button type="button" data-g="pago" data-id="'+c.id+'">✔ Marcar pago</button>'
        :'<button type="button" data-g="desfazer-pago" data-id="'+c.id+'">↩️ Desfazer pago</button>')+
      '<button type="button" data-g="apagar-cobranca" data-id="'+c.id+'">🗑️</button></div></div>';
  }).join(""):'<p class="sub">Nenhuma cobrança registrada.</p>';
}
async function qrCadastro(){
  const box=$("gCadastroQr"); if(!box||box.dataset.done)return;
  try{ if(typeof drawQrCanvas==="function"){
    const c=await drawQrCanvas(CADASTRO_URL,220);
    if(c){c.style.cssText="background:#fff;padding:10px;border-radius:12px;max-width:80%";
      box.innerHTML="";box.appendChild(c);box.dataset.done="1"} } }catch(e){}
}
function copiar(txt,msg){
  const fim=()=>{try{toast(msg)}catch(e){}};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(fim).catch(()=>prompt("Copie:",txt));
  else prompt("Copie:",txt);
}
sec.addEventListener("click",e=>{
  const b=e.target.closest("[data-g]"); if(!b)return;
  const acao=b.dataset.g;
  if(acao==="adicionar"){const t=document.querySelector('#steps button[data-go="0"]');if(t)t.click()}
  else if(acao==="agenda"){const t=document.querySelector('#steps button[data-pk-go="9"]');if(t)t.click()}
  else if(acao==="cadastro"){$("gCadastro").classList.toggle("hidden");qrCadastro();
    $("gCadastro").scrollIntoView({behavior:"smooth"})}
  else if(acao==="feedbacks"){$("gFeedbacks").classList.toggle("hidden");
    $("gFeedbacks").scrollIntoView({behavior:"smooth"})}
  else if(acao==="avisos"){renderGestao();window.scrollTo({top:0,behavior:"smooth"});
    try{toast(avisos().length?avisos().length+" aviso(s) no topo":"Nenhum aviso agora ✅")}catch(_){}}
  else if(acao==="atualizacoes"){
    fetch("version.json?t="+Date.now(),{cache:"no-store"}).then(r=>r.json()).then(v=>{
      const atual=(typeof VERSION!=="undefined")?VERSION:"";
      if(v.version&&atual&&v.version!==atual){try{toast("Nova versão: "+v.version+" — toque em Atualizar no topo")}catch(_){}
        if(typeof checkUpdate==="function")checkUpdate();window.scrollTo({top:0,behavior:"smooth"})}
      else try{toast("✅ Você já está na versão mais nova ("+atual+")")}catch(_){}
    }).catch(()=>{try{toast("Sem internet para conferir agora")}catch(_){}});}
  else if(acao==="copiar-cadastro")copiar(CADASTRO_URL,"🔗 Link de cadastro copiado");
  else if(acao==="whats-cadastro")window.open("https://wa.me/?text="+encodeURIComponent(
    "Olá! Sou Jailson Silva, Personal Trainer. Preencha sua anamnese por este link para eu montar seu treino: "+CADASTRO_URL),"_blank");
  else if(acao==="share-cadastro"){
    const d={title:"Cadastro — Jailson Silva Personal Trainer",
      text:"Preencha sua anamnese para o Jailson Silva montar seu treino:",url:CADASTRO_URL};
    if(navigator.share)navigator.share(d).catch(()=>{});
    else copiar(CADASTRO_URL,"🔗 Link de cadastro copiado");}
  else if(acao==="toggle-ativo"){const k=key(b.dataset.nome);
    g.inativos=g.inativos.includes(k)?g.inativos.filter(x=>x!==k):[...g.inativos,k];
    gSave();renderGestao();}
  else if(acao==="whats-aluno"&&PK)PK.abrirWhats(b.dataset.nome,
    "Olá, "+b.dataset.nome.split(/\s+/)[0]+"! Tudo bem? 💪");
  else if(acao==="salvar-feedback"){const aluno=$("gFbAluno").value;
    if(!aluno){try{toast("Escolha o aluno")}catch(_){}return}
    g.feedbacks.push({id:Date.now().toString(36),aluno,nota:+$("gFbNota").value||5,
      data:$("gFbData").value||today(),texto:$("gFbTexto").value.trim()});
    $("gFbTexto").value="";gSave();renderGestao();try{toast("💬 Feedback salvo")}catch(_){}}
  else if(acao==="apagar-feedback"){g.feedbacks=g.feedbacks.filter(f=>f.id!==b.dataset.id);gSave();renderGestao()}
  else if(acao==="pedir-feedback"&&PK){const aluno=$("gFbAluno").value;
    if(!aluno){try{toast("Escolha o aluno")}catch(_){}return}
    PK.abrirWhats(aluno,"Olá, "+aluno.split(/\s+/)[0]+"! Como você está se sentindo com o treino? "+
      "Me conta o que está gostando e o que quer ajustar — seu feedback me ajuda a deixar o treino cada vez melhor pra você. 💪");}
  else if(acao==="salvar-mensalidade"){const aluno=$("gFinAluno").value,valor=num($("gFinValor").value),
      dia=Math.max(1,Math.min(31,parseInt($("gFinDia").value)||10));
    if(!aluno||!(valor>0)){try{toast("Escolha o aluno e informe o valor")}catch(_){}return}
    g.mensalidades[key(aluno)]={valor:String(valor),dia};gSave();renderGestao();
    try{toast("💰 Mensalidade salva: "+money(valor)+" dia "+dia)}catch(_){}}
  else if(acao==="apagar-mensalidade"){delete g.mensalidades[b.dataset.k];gSave();renderGestao()}
  else if(acao==="gerar-mes"){
    if(!PK)return;
    const [ano,mes]=today().split("-").map(Number);
    const ultimo=new Date(ano,mes,0).getDate();let novas=0;
    Object.entries(g.mensalidades).forEach(([k,m])=>{
      if(g.inativos.includes(k))return;
      const venc=ano+"-"+String(mes).padStart(2,"0")+"-"+String(Math.min(m.dia,ultimo)).padStart(2,"0");
      const ja=(pk().charges||[]).some(c=>key(c.aluno)===k&&c.vencimento===venc&&num(c.valor)===num(m.valor));
      if(ja)return;
      const a=alunos().find(x=>key(x.nome)===k);
      pk().charges.push({id:PK.id(),aluno:a?a.nome:k,valor:String(m.valor),vencimento:venc,
        status:"pendente",obs:"Mensalidade"});
      novas++;});
    PK.save();PK.render();renderGestao();
    try{toast(novas?"🗓️ "+novas+" cobrança(s) gerada(s) para este mês":"Nada novo: cobranças do mês já geradas")}catch(_){}}
  else if(acao==="pago"||acao==="desfazer-pago"||acao==="apagar-cobranca"||acao==="cobrar"){
    if(!PK)return;
    const c=(pk().charges||[]).find(x=>x.id===b.dataset.id); if(!c)return;
    if(acao==="pago"){c.status="pago";c.pagoEm=today()}
    else if(acao==="desfazer-pago"){c.status="pendente";delete c.pagoEm}
    else if(acao==="apagar-cobranca"){if(!confirm("Apagar esta cobrança?"))return;
      pk().charges=pk().charges.filter(x=>x.id!==c.id)}
    else{PK.abrirWhats(c.aluno,"Olá, "+c.aluno.split(/\s+/)[0]+"! Tudo bem? Passando para lembrar da mensalidade de "+
      money(c.valor)+", com vencimento em "+fmtD(c.vencimento)+". Quando puder, me confirma o pagamento por aqui. Obrigado! 🙏");return}
    PK.save();PK.render();renderGestao();}
});
if(location.hash==="#inicio")showGestao();
})();
