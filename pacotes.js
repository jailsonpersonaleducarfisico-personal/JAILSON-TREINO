/* Jailson Treino — Pacotes 2, 3 e 4 (módulo aditivo, offline-first)
   Pacote 2: Treinar agora offline + carga/esforço/dor + progressão + meta/streak
   Pacote 3: Evolução + check-in + aluno sumido + avaliação física
   Pacote 4: Agenda + cobrança manual + modelos de mensagem + página pública (prévia interna)
   Não altera o gerador (Pacote 1): dados próprios em localStorage, telas novas 8/9/10.
   Nada é enviado automaticamente: WhatsApp só abre no toque do professor. */
(function(){
"use strict";

/* ---------- lógica pura (testável fora do navegador) ---------- */
function pkNum(v){let t=String(v??"").trim();if(t.includes(","))t=t.replace(/\./g,"").replace(",",".");const n=parseFloat(t);return isFinite(n)?n:0}
function pkKey(nome){return String(nome||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ")}
function pkISO(d){const x=new Date(d);return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")}
function pkToday(){return pkISO(new Date())}
function pkDaysAgo(iso,hoje){if(!iso)return Infinity;const a=new Date(iso+"T12:00:00"),b=new Date((hoje||pkToday())+"T12:00:00");return Math.round((b-a)/864e5)}
function pkWeekStart(iso){const d=new Date((iso||pkToday())+"T12:00:00");const dow=(d.getDay()+6)%7;d.setDate(d.getDate()-dow);return pkISO(d)}
function pkAddDays(iso,n){const d=new Date(iso+"T12:00:00");d.setDate(d.getDate()+n);return pkISO(d)}
function pkFmtData(iso){if(!iso)return "—";const p=String(iso).slice(0,10).split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:iso}
function pkMoney(v){return pkNum(v).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}
function pkIMC(peso,alturaCm){const p=pkNum(peso),a=pkNum(alturaCm)/100;return p>0&&a>0?+(p/(a*a)).toFixed(1):null}
function pkRound05(v){return Math.round(v*2)/2}
/* Progressão segura a partir das séries feitas: dor manda parar/reduzir antes de qualquer aumento. */
function pkProgressao(sets){
  const done=(sets||[]).filter(s=>s&&s.done);
  if(!done.length)return{acao:"sem-registro",texto:"Sem série concluída registrada — repetir a prescrição e registrar carga, esforço e dor."};
  const dorMax=Math.min(10,Math.max(...done.map(s=>pkNum(s.dor))));
  const rpes=done.map(s=>Math.min(10,pkNum(s.esforco))).filter(x=>x>0);
  const rpe=rpes.length?rpes.reduce((a,b)=>a+b,0)/rpes.length:0;
  const cargaMax=Math.max(...done.map(s=>pkNum(s.carga)));
  const todas=(sets||[]).every(s=>s.done);
  if(dorMax>=7)return{acao:"parar",cargaSugerida:null,texto:"⛔ Dor "+dorMax+"/10: parar este exercício, não progredir e avisar o professor. Se persistir, procurar avaliação profissional."};
  if(dorMax>=4)return{acao:"reduzir",cargaSugerida:cargaMax?pkRound05(cargaMax*0.9):null,texto:"⚠️ Dor "+dorMax+"/10: reduzir ~10%"+(cargaMax?" (para ~"+pkRound05(cargaMax*0.9)+" kg)":"")+", conferir técnica e avisar o professor. Sem progressão hoje."};
  if(!todas)return{acao:"manter",cargaSugerida:cargaMax||null,texto:"Manter a carga"+(cargaMax?" ("+cargaMax+" kg)":"")+" e completar todas as séries/repetições antes de aumentar."};
  if(rpe>0&&rpe<=7){
    if(cargaMax>0){const nova=Math.max(pkRound05(cargaMax*1.05),cargaMax+0.5);return{acao:"aumentar",cargaSugerida:nova,texto:"✅ Todas as séries, esforço médio "+rpe.toFixed(1)+"/10 e dor baixa: próxima vez ~"+nova+" kg (+5%)."}}
    return{acao:"aumentar",cargaSugerida:null,texto:"✅ Todas as séries com esforço médio "+rpe.toFixed(1)+"/10: próxima vez +2 repetições por série (peso do corpo)."};
  }
  if(rpe>0&&rpe<=8.5){
    if(cargaMax>0){const nova=Math.max(pkRound05(cargaMax*1.025),cargaMax+0.5);return{acao:"aumentar-leve",cargaSugerida:nova,texto:"Todas as séries, esforço médio "+rpe.toFixed(1)+"/10: subir leve para ~"+nova+" kg ou +1 repetição por série."}}
    return{acao:"aumentar-leve",cargaSugerida:null,texto:"Todas as séries, esforço médio "+rpe.toFixed(1)+"/10: +1 repetição por série na próxima."};
  }
  if(!rpe)return{acao:"manter",cargaSugerida:cargaMax||null,texto:"Manter a carga"+(cargaMax?" ("+cargaMax+" kg)":"")+" e registrar o esforço (0–10) para decidir a progressão."};
  return{acao:"manter",cargaSugerida:cargaMax||null,texto:"Esforço alto ("+rpe.toFixed(1)+"/10): manter a carga"+(cargaMax?" ("+cargaMax+" kg)":"")+" e consolidar a técnica antes de aumentar."};
}
function pkVolumeEx(sets){return (sets||[]).filter(s=>s&&s.done).reduce((t,s)=>t+pkNum(s.carga)*pkNum(s.reps),0)}
/* Meta/streak: semanas (seg–dom) seguidas batendo a meta de treinos. */
function pkMetaSemana(sessions,aluno,meta,hoje){
  const k=pkKey(aluno),ini=pkWeekStart(hoje),fim=pkAddDays(ini,6);
  const feitos=(sessions||[]).filter(s=>pkKey(s.aluno)===k&&s.data>=ini&&s.data<=fim).length;
  return{feitos,meta:Math.max(1,pkNum(meta)||3),inicio:ini,fim,batida:feitos>=Math.max(1,pkNum(meta)||3)};
}
function pkStreak(sessions,aluno,meta,hoje){
  const m=Math.max(1,pkNum(meta)||3);let semana=pkWeekStart(hoje);
  const conta=ini=>{const fim=pkAddDays(ini,6);return (sessions||[]).filter(s=>pkKey(s.aluno)===pkKey(aluno)&&s.data>=ini&&s.data<=fim).length>=m};
  if(!conta(semana))semana=pkAddDays(semana,-7); /* semana atual ainda em aberto não quebra a sequência */
  let n=0;while(conta(semana)&&n<520){n++;semana=pkAddDays(semana,-7)}
  return n;
}
/* Sumido: sem treino NEM check-in há X dias (ou nunca registrou). */
function pkSumidos(alunos,sessions,checkins,diasLimite,hoje){
  const lim=Math.max(1,pkNum(diasLimite)||7);
  return (alunos||[]).map(a=>{
    const nome=typeof a==="string"?a:a.nome,k=pkKey(nome);
    const datas=[...(sessions||[]).filter(s=>pkKey(s.aluno)===k).map(s=>s.data),
                 ...(checkins||[]).filter(c=>pkKey(c.aluno)===k).map(c=>c.data)].filter(Boolean).sort();
    const ultimo=datas.length?datas[datas.length-1]:null;
    return{nome,whats:(a&&a.whats)||"",ultimo,dias:ultimo?pkDaysAgo(ultimo,hoje):null};
  }).filter(x=>x.nome&&(x.ultimo===null||x.dias>=lim))
    .sort((a,b)=>(b.dias??9999)-(a.dias??9999));
}
function pkStatusCobranca(c,hoje){
  if(!c)return"pendente";if(c.status==="pago")return"pago";
  const h=hoje||pkToday();
  if(c.vencimento&&c.vencimento<h)return"atrasado";
  if(c.vencimento===h)return"vence-hoje";
  return"pendente";
}
function pkPreencherModelo(texto,dados){
  return String(texto||"").replace(/\{(\w+)\}/g,(m,k)=>dados&&dados[k]!=null&&dados[k]!==""?String(dados[k]):m);
}
const PK_MODELOS_PADRAO=[
 {id:"boas-vindas",nome:"Boas-vindas",texto:"Olá, {nome}! Seja bem-vindo(a) ao time Jailson Silva Personal Trainer 💪 Força, segurança e constância. Qualquer dúvida no treino, me chama aqui."},
 {id:"lembrete",nome:"Lembrete de treino/aula",texto:"Olá, {nome}! Passando para lembrar do nosso treino {data} às {hora}. Te espero! 💪"},
 {id:"sumido",nome:"Aluno sumido (reativação)",texto:"Olá, {nome}! Senti sua falta nos treinos. Está tudo bem? Vamos retomar no seu ritmo — me diz um dia bom para você que eu organizo. 💪"},
 {id:"cobranca",nome:"Cobrança manual (mensalidade)",texto:"Olá, {nome}! Tudo bem? Passando para lembrar da mensalidade de {valor}, com vencimento em {data}. Quando puder, me confirma o pagamento por aqui. Obrigado! 🙏"},
 {id:"meta",nome:"Parabéns pela meta/streak",texto:"Parabéns, {nome}! 🎉 Você bateu a meta da semana. Constância é o que traz resultado — seguimos juntos! 💪"},
 {id:"avaliacao",nome:"Chamar para avaliação física",texto:"Olá, {nome}! Está na hora da nossa avaliação física para medir sua evolução 📈 Me diz um horário bom {data} que eu reservo para você."}
];
if(typeof module!=="undefined"&&module.exports){
  module.exports={pkNum,pkKey,pkISO,pkDaysAgo,pkWeekStart,pkAddDays,pkFmtData,pkMoney,pkIMC,
    pkProgressao,pkVolumeEx,pkMetaSemana,pkStreak,pkSumidos,pkStatusCobranca,pkPreencherModelo,PK_MODELOS_PADRAO};
}
if(typeof document==="undefined")return;

/* ---------- estado (chave própria: atualizar o app não apaga) ---------- */
const PK_KEY="jailsonTreinoPacotesV1";
const PK_VAZIO=()=>({sessions:[],checkins:[],assessments:[],appointments:[],charges:[],
  goals:{},templates:null,publicPage:{},activeSession:null,alunoAtual:"",sumidoDias:7});
let pk=PK_VAZIO();
try{const raw=JSON.parse(localStorage.getItem(PK_KEY)||"null");if(raw&&typeof raw==="object")pk={...PK_VAZIO(),...raw}}catch(e){}
function pkSave(){
  try{localStorage.setItem(PK_KEY,JSON.stringify(pk));return true}
  catch(e){try{toast("⚠️ Memória do aparelho cheia: exporte o backup na Agenda e apague registros antigos")}catch(_){}return false}
}
function pkId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function pkAluno(){return (pk.alunoAtual||"").trim()}
function pkGoal(aluno){return pk.goals[pkKey(aluno)]||{metaSemana:3,metaTexto:""}}
function pkAlunosConhecidos(){
  const map=new Map();
  const add=(nome,whats)=>{const n=String(nome||"").trim();if(!n)return;const k=pkKey(n);
    if(!map.has(k))map.set(k,{nome:n,whats:whats||""});else if(whats&&!map.get(k).whats)map.get(k).whats=whats};
  try{(typeof loadStudents==="function"?loadStudents():[]).forEach(a=>add(a.nome,a.whats))}catch(e){}
  try{if(typeof student!=="undefined"&&student.nome)add(student.nome,student.fone)}catch(e){}
  [pk.sessions,pk.checkins,pk.assessments,pk.appointments,pk.charges].forEach(l=>(l||[]).forEach(x=>add(x.aluno,x.whats)));
  if(pk.alunoAtual)add(pk.alunoAtual,"");
  return[...map.values()].sort((a,b)=>a.nome.localeCompare(b.nome,"pt-BR"));
}
function pkWhatsDe(aluno){
  const a=pkAlunosConhecidos().find(x=>pkKey(x.nome)===pkKey(aluno));
  let d=a?a.whats:"";
  try{if(!d&&typeof student!=="undefined"&&pkKey(student.nome)===pkKey(aluno))d=student.fone||""}catch(e){}
  try{return typeof cleanPhone==="function"?cleanPhone(d):String(d||"").replace(/\D/g,"")}catch(e){return String(d||"").replace(/\D/g,"")}
}
function pkAbrirWhats(aluno,texto){
  const d=pkWhatsDe(aluno);
  if(d.length<12){toast("Confira o WhatsApp de "+(aluno||"aluno")+" na pasta de alunos (etapa 5)");return}
  window.open("https://wa.me/"+d+"?text="+encodeURIComponent(texto),"_blank");
}
function pkModelo(id){
  const lista=pk.templates&&pk.templates.length?pk.templates:PK_MODELOS_PADRAO;
  return lista.find(t=>t.id===id)||PK_MODELOS_PADRAO.find(t=>t.id===id)||{texto:""};
}
function pkPrimeiroNome(nome){return String(nome||"").trim().split(/\s+/)[0]||""}

/* ---------- telas 8/9/10 (injetadas, sem tocar nas telas do Pacote 1) ---------- */
const pkCss=document.createElement("style");
pkCss.textContent=`
.pk-badge{display:inline-block;border-radius:999px;padding:5px 12px;font-size:13px;font-weight:800;margin:3px 2px;border:1px solid #444;background:#242424}
.pk-badge.on{background:#0d2b18;border-color:#1f7a45;color:#b7f4cc}.pk-badge.off{background:#3a0d12;border-color:#a4133c;color:#ffd6dd}
.pk-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:430px){.pk-grid{grid-template-columns:1fr}}
.pk-stat{background:#141414;border:1px solid #3a3a3a;border-radius:14px;padding:13px;text-align:center}
.pk-stat b{display:block;font-size:26px;line-height:1.1}.pk-stat small{color:#bbb}
.pk-bar{height:14px;background:#2b2b2b;border-radius:999px;overflow:hidden;margin:8px 0}
.pk-bar i{display:block;height:100%;background:linear-gradient(90deg,#ef233c,#ffb703);border-radius:999px}
.pk-item{background:#242424;border:1px solid #3a3a3a;border-radius:14px;padding:12px;margin:8px 0;line-height:1.45}
.pk-item small{color:#bbb;display:block}
.pk-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.pk-btns button{flex:1 1 120px;min-height:48px;border:1px solid #555;background:#111;color:#fff;border-radius:12px;padding:10px;font-size:15px;font-weight:800;cursor:pointer}
.pk-btns button.red{background:linear-gradient(180deg,#ef233c,#c1121f);border:0}
.pk-btns button.green{background:#128c4a;border:0}
.pk-ex{background:#141414;border:1px solid #3a3a3a;border-radius:16px;padding:14px;margin:12px 0}
.pk-ex h4{margin:0 0 2px;font-size:17px}.pk-ex .scheme{color:#ff8fa3;font-weight:800;font-size:14px}
.pk-sethead,.pk-set{display:grid;grid-template-columns:30px 1fr 1fr 62px 54px 42px;gap:6px;align-items:center;margin-top:8px}
.pk-sethead{font-size:11px;color:#aaa;text-transform:uppercase;letter-spacing:.03em;text-align:center}
.pk-set input{padding:11px 6px;font-size:16px;text-align:center;border-radius:10px;min-width:0;width:100%}
.pk-set .n{text-align:center;font-weight:800;color:#ff8fa3}
.pk-set label{display:flex;align-items:center;justify-content:center;margin:0}
.pk-set input[type=checkbox]{width:30px;height:30px;accent-color:#1f7a45}
.pk-timer{font-size:34px;font-weight:900;text-align:center;letter-spacing:.03em;margin:6px 0}
.pk-warn{background:#3a0d12;border:1px solid #a4133c;color:#ffd6dd;border-radius:12px;padding:11px 12px;margin-top:10px;line-height:1.45}
.pk-good{background:#0d2b18;border:1px solid #1f7a45;color:#b7f4cc;border-radius:12px;padding:11px 12px;margin-top:10px;line-height:1.45}
.pk-public{background:#fff;color:#111;border-radius:18px;padding:20px;text-align:center;margin-top:12px}
.pk-public img{width:min(300px,85%)}.pk-public h3{color:#111;font-size:22px;margin:8px 0 2px}
.pk-public .slog{color:#c1121f;font-style:italic;font-weight:700}
.pk-public p{line-height:1.55;white-space:pre-line;text-align:left}
.pk-tag{display:inline-block;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:800}
.pk-tag.pago{background:#0d2b18;color:#b7f4cc}.pk-tag.atrasado{background:#3a0d12;color:#ffd6dd}
.pk-tag.pendente{background:#3a2d05;color:#ffe1a8}.pk-tag.vence-hoje{background:#7f1d1d;color:#fff}
.pk-tag.feito{background:#0d2b18;color:#b7f4cc}.pk-tag.cancelado{background:#333;color:#bbb}
@media(max-width:640px){.pk-sethead,.pk-set{grid-template-columns:26px minmax(0,1fr) minmax(0,1fr) 52px 46px 36px;gap:4px}.pk-set input{padding:10px 2px}.pk-public img{width:min(228px,70%)}}`;
document.head.appendChild(pkCss);

function pkAlunoSelectHTML(id){
  return `<label>Aluno</label><select id="${id}" class="pk-aluno-sel"></select>
  <div class="row"><input id="${id}Novo" placeholder="Ou digite um nome novo">
  <button class="btn dark" data-pk="usar-aluno" data-sel="${id}" style="flex:0 0 110px;margin-top:0">Usar</button></div>`;
}
const pkWrap=document.querySelector(".wrap");
const pkVer=pkWrap.querySelector(".ver");
function pkScreen(html){
  const s=document.createElement("section");
  s.className="card screen hidden pk-screen";s.innerHTML=html;
  pkWrap.insertBefore(s,pkVer);return s;
}
const pkSessao=pkScreen(`
  <h2>8. ▶️ Treinar agora</h2>
  <p class="sub">Treino do plano atual, registro de <b>carga, esforço (0–10) e dor (0–10)</b> por série.
  Funciona <b>offline</b>: tudo fica salvo neste aparelho e o treino em andamento continua de onde parou se fechar o app.</p>
  <div id="pkNet"></div>
  ${pkAlunoSelectHTML("pkAlunoTreino")}
  <div id="pkMetaBox"></div>
  <h3>🎯 Meta da semana</h3>
  <div class="row">
    <div><label>Treinos por semana</label><input id="pkMetaSemana" inputmode="numeric" placeholder="Ex.: 3"></div>
    <div><label>Meta (texto)</label><input id="pkMetaTexto" placeholder="Ex.: não faltar seg/qua/sex"></div>
  </div>
  <button class="btn dark" data-pk="salvar-meta">💾 Salvar meta</button>
  <h3>▶️ Começar</h3>
  <label>De onde vem o treino?</label>
  <select id="pkFonte">
    <option value="plano">Plano gerado (etapa 4)</option>
    <option value="casa">Treino em casa (etapa 6)</option>
  </select>
  <label>Dia do plano</label><select id="pkDiaPlano"></select>
  <button class="btn red" data-pk="iniciar">▶️ Treinar agora</button>
  <button class="btn dark" data-pk="demo">🧪 Carregar aluno fictício (só para testar)</button>
  <div id="pkAtivo"></div>
  <h3>📚 Últimos treinos registrados</h3>
  <div id="pkHistorico"></div>
  <div class="note">⚠️ Dor forte (7+/10) = parar o exercício e avisar o professor. A progressão sugerida é apoio — a decisão final é do Jailson.</div>`);

const pkEvolucao=pkScreen(`
  <h2>9. 📈 Evolução</h2>
  <p class="sub">Check-in semanal, evolução de cargas, quem <b>sumiu</b> e avaliação física — tudo salvo neste aparelho, sem internet.</p>
  ${pkAlunoSelectHTML("pkAlunoEvo")}
  <div id="pkEvoResumo"></div>
  <h3>✅ Check-in semanal</h3>
  <div class="row">
    <div><label>Data</label><input id="pkCkData" type="date"></div>
    <div><label>Peso (kg)</label><input id="pkCkPeso" inputmode="decimal" placeholder="Ex.: 74,5"></div>
    <div><label>Cintura (cm)</label><input id="pkCkCintura" inputmode="decimal" placeholder="Ex.: 82"></div>
  </div>
  <div class="row">
    <div><label>Energia (0–10)</label><input id="pkCkEnergia" inputmode="numeric" placeholder="0 a 10"></div>
    <div><label>Sono (0–10)</label><input id="pkCkSono" inputmode="numeric" placeholder="0 a 10"></div>
    <div><label>Adesão ao treino (0–10)</label><input id="pkCkAdesao" inputmode="numeric" placeholder="0 a 10"></div>
  </div>
  <label>Observação</label><textarea id="pkCkObs" placeholder="Ex.: semana corrida, dormiu mal, dor leve no ombro…"></textarea>
  <button class="btn red" data-pk="salvar-checkin">💾 Salvar check-in</button>
  <div id="pkCheckins"></div>
  <h3>🏋️ Evolução de cargas</h3>
  <div id="pkCargas"></div>
  <h3>👀 Aluno sumido</h3>
  <div class="row">
    <div><label>Sem treino/check-in há (dias)</label><input id="pkSumidoDias" inputmode="numeric"></div>
    <button class="btn dark" data-pk="salvar-sumido" style="flex:0 0 110px;margin-top:auto">Aplicar</button>
  </div>
  <div id="pkSumidos"></div>
  <p class="sub">O botão só <b>abre</b> o WhatsApp com a mensagem pronta — nada é enviado sozinho.</p>
  <h3>📏 Avaliação física</h3>
  <div class="row">
    <div><label>Data</label><input id="pkAvData" type="date"></div>
    <div><label>Peso (kg)</label><input id="pkAvPeso" inputmode="decimal"></div>
    <div><label>Altura (cm)</label><input id="pkAvAltura" inputmode="decimal"></div>
  </div>
  <div class="row">
    <div><label>Cintura (cm)</label><input id="pkAvCintura" inputmode="decimal"></div>
    <div><label>Quadril (cm)</label><input id="pkAvQuadril" inputmode="decimal"></div>
  </div>
  <div class="row">
    <div><label>Braço (cm)</label><input id="pkAvBraco" inputmode="decimal"></div>
    <div><label>Coxa (cm)</label><input id="pkAvCoxa" inputmode="decimal"></div>
    <div><label>Próxima avaliação</label><input id="pkAvProxima" type="date"></div>
  </div>
  <label>Observação</label><textarea id="pkAvObs" placeholder="Ex.: foco em posterior, reavaliar joelho…"></textarea>
  <button class="btn red" data-pk="salvar-avaliacao">💾 Salvar avaliação</button>
  <div id="pkAvaliacoes"></div>`);

const pkAgenda=pkScreen(`
  <h2>10. 🗓️ Agenda e cobrança</h2>
  <p class="sub">Agenda, <b>cobrança manual</b> (sem Pix automático e sem envio sozinho), modelos de mensagem e a prévia da página pública.</p>
  ${pkAlunoSelectHTML("pkAlunoAgenda")}
  <h3>🗓️ Novo compromisso</h3>
  <div class="row">
    <div><label>Data</label><input id="pkAgData" type="date"></div>
    <div><label>Hora</label><input id="pkAgHora" type="time"></div>
  </div>
  <label>Tipo</label>
  <select id="pkAgTipo"><option>Treino acompanhado</option><option>Avaliação física</option><option>Check-in / conversa</option><option>Aula experimental</option><option>Outro</option></select>
  <label>Observação</label><input id="pkAgObs" placeholder="Ex.: levar ficha, foco em pernas…">
  <button class="btn red" data-pk="salvar-compromisso">➕ Agendar</button>
  <div id="pkCompromissos"></div>
  <h3>💰 Cobrança manual</h3>
  <div class="row">
    <div><label>Valor (R$)</label><input id="pkCbValor" inputmode="decimal" placeholder="Ex.: 150,00"></div>
    <div><label>Vencimento</label><input id="pkCbVenc" type="date"></div>
  </div>
  <label>Observação</label><input id="pkCbObs" placeholder="Ex.: mensalidade, pacote 12 aulas…">
  <button class="btn red" data-pk="salvar-cobranca">➕ Registrar cobrança</button>
  <div id="pkCobrancaResumo"></div>
  <div id="pkCobrancas"></div>
  <p class="sub">Cobrar = abrir o WhatsApp com o texto pronto, no seu toque. O app não cobra nem recebe sozinho.</p>
  <h3>✉️ Modelos de mensagem</h3>
  <label>Modelo</label><select id="pkTplSel"></select>
  <label>Texto — use {nome}, {valor}, {data}, {hora}</label>
  <textarea id="pkTplTexto" style="min-height:110px"></textarea>
  <div class="pk-btns">
    <button data-pk="salvar-modelo">💾 Salvar modelo</button>
    <button data-pk="copiar-modelo">📋 Copiar preenchido</button>
    <button data-pk="restaurar-modelos">↩️ Restaurar padrões</button>
  </div>
  <h3>🌐 Página pública (prévia interna)</h3>
  <p class="sub">Monte e confira aqui dentro. <b>Nada é publicado</b> por esta tela — publicar é uma decisão separada.</p>
  <label>Título</label><input id="pkPubTitulo" placeholder="Ex.: Jailson Silva — Personal Trainer">
  <label>Chamada</label><input id="pkPubChamada" placeholder="Ex.: Treino com força, segurança e constância">
  <label>Serviços (um por linha)</label><textarea id="pkPubServicos" placeholder="Treino acompanhado&#10;Ficha personalizada&#10;Avaliação física"></textarea>
  <label>Horários / local</label><input id="pkPubHorarios" placeholder="Ex.: Seg a sex, 6h–20h · Codó/MA">
  <div class="row">
    <div><label>WhatsApp público</label><input id="pkPubWhats" inputmode="tel" placeholder="99 99999-9999"></div>
    <div><label>Instagram</label><input id="pkPubInsta" placeholder="@seuinstagram"></div>
  </div>
  <button class="btn dark" data-pk="salvar-publica">💾 Salvar e atualizar prévia</button>
  <div id="pkPublica"></div>
  <div class="pk-btns">
    <button data-pk="copiar-publica">📋 Copiar texto de divulgação</button>
    <button data-pk="compartilhar-publica">📲 Compartilhar texto</button>
  </div>
  <h3>🛟 Backup destes pacotes</h3>
  <p class="sub">Exporte treinos, check-ins, agenda e cobranças em um arquivo e guarde em local seguro (contém dados pessoais). Importar substitui os dados dos Pacotes 2–4 neste aparelho.</p>
  <div class="pk-btns">
    <button data-pk="exportar">⬇️ Exportar backup</button>
    <button data-pk="importar">⬆️ Importar backup</button>
  </div>
  <input type="file" id="pkImportFile" accept="application/json" class="hidden">
  <button class="btn dark" data-pk="apagar-demo">🧪 Apagar dados fictícios de teste</button>`);

/* ---------- renderização ---------- */
const pk$=id=>document.getElementById(id);
function pkRenderAlunos(){
  const alunos=pkAlunosConhecidos();
  document.querySelectorAll(".pk-aluno-sel").forEach(sel=>{
    const atual=pkAluno();
    sel.innerHTML=(alunos.length?alunos.map(a=>`<option value="${esc(a.nome)}">${esc(a.nome)}</option>`).join("")
      :'<option value="">Nenhum aluno ainda — digite o nome abaixo</option>');
    if(atual&&alunos.some(a=>pkKey(a.nome)===pkKey(atual)))sel.value=alunos.find(a=>pkKey(a.nome)===pkKey(atual)).nome;
  });
}
function pkRenderNet(){
  const on=navigator.onLine;
  pk$("pkNet").innerHTML=`<span class="pk-badge ${on?"on":"off"}">${on?"🟢 Com internet":"🔴 Sem internet — treino offline ativo"}</span>
  <span class="pk-badge">💾 Salvo neste aparelho</span>`;
}
function pkRenderMeta(){
  const aluno=pkAluno(),g=pkGoal(aluno);
  if(document.activeElement!==pk$("pkMetaSemana"))pk$("pkMetaSemana").value=g.metaSemana||3;
  if(document.activeElement!==pk$("pkMetaTexto"))pk$("pkMetaTexto").value=g.metaTexto||"";
  if(!aluno){pk$("pkMetaBox").innerHTML='<div class="note">Escolha ou digite o aluno para ver meta e sequência.</div>';return}
  const m=pkMetaSemana(pk.sessions,aluno,g.metaSemana),st=pkStreak(pk.sessions,aluno,g.metaSemana);
  const pct=Math.min(100,Math.round(m.feitos/m.meta*100));
  pk$("pkMetaBox").innerHTML=`
   <div class="pk-grid">
     <div class="pk-stat"><b>${m.feitos}/${m.meta}</b><small>treinos nesta semana<br>(${pkFmtData(m.inicio)} a ${pkFmtData(m.fim)})</small></div>
     <div class="pk-stat"><b>🔥 ${st}</b><small>semana(s) seguidas<br>batendo a meta</small></div>
   </div>
   <div class="pk-bar"><i style="width:${pct}%"></i></div>
   ${m.batida?'<div class="pk-good">🎉 Meta da semana batida! Parabéns, '+esc(pkPrimeiroNome(aluno))+'!</div>'
     :'<p class="sub">Faltam '+(m.meta-m.feitos)+' treino(s) para bater a meta'+(g.metaTexto?' — '+esc(g.metaTexto):"")+'.</p>'}`;
}
function pkRenderDiaPlano(){
  const sel=pk$("pkDiaPlano");let dias=[];
  try{dias=(typeof planData!=="undefined"?planData:[]).map((d,i)=>({i,nome:(typeof WEEK!=="undefined"?WEEK[d.weekday][0]+" — ":"")+"Treino "+d.name+" ("+d.exs.length+" exercícios)"}))}catch(e){}
  sel.innerHTML=dias.length?dias.map(d=>`<option value="${d.i}">${esc(d.nome)}</option>`).join("")
    :'<option value="">Nenhum plano gerado ainda (etapa 4)</option>';
  try{const hoje=new Date().getDay();const idx=(typeof planData!=="undefined"?planData:[]).findIndex(d=>d.weekday===hoje);
    if(idx>=0)sel.value=String(idx)}catch(e){}
}
function pkSetsPadrao(e){
  let scheme="";try{scheme=typeof schemeText==="function"?schemeText(e):""}catch(_){}
  const m=scheme.match(/(\d+)\s*×/);const n=m?Math.min(8,Math.max(1,+m[1])):3;
  return{scheme,sets:Array.from({length:n},()=>({carga:"",reps:"",esforco:"",dor:"",done:false}))};
}
function pkUltimaCarga(aluno,nomeEx){
  const s=[...pk.sessions].filter(x=>pkKey(x.aluno)===pkKey(aluno))
    .sort((a,b)=>String(b.data).localeCompare(String(a.data)))
    .find(x=>(x.exs||[]).some(e=>pkKey(e.n)===pkKey(nomeEx)));
  if(!s)return null;
  const e=s.exs.find(e=>pkKey(e.n)===pkKey(nomeEx));
  const cargas=(e.sets||[]).filter(x=>x.done).map(x=>pkNum(x.carga)).filter(x=>x>0);
  return cargas.length?{carga:Math.max(...cargas),data:s.data}:null;
}
function pkRenderAtivo(){
  const box=pk$("pkAtivo"),a=pk.activeSession;
  if(!a){box.innerHTML="";return}
  const total=a.exs.reduce((t,e)=>t+e.sets.length,0);
  const feitas=a.exs.reduce((t,e)=>t+e.sets.filter(s=>s.done).length,0);
  box.innerHTML=`
   <div class="pk-ex" style="border-color:#d90429">
     <h4>▶️ Treinando: ${esc(a.aluno)}</h4>
     <span class="scheme">${esc(a.diaNome||"Treino")} · ${pkFmtData(a.data)} · ${feitas}/${total} séries feitas</span>
     <div class="pk-timer" id="pkElapsed">00:00</div>
     <div class="pk-bar"><i style="width:${total?Math.round(feitas/total*100):0}%"></i></div>
     <div class="pk-btns">
       <button data-pk="descanso" data-seg="60">⏱️ Descanso 60s</button>
       <button data-pk="descanso" data-seg="90">⏱️ Descanso 90s</button>
       <button data-pk="descanso" data-seg="120">⏱️ Descanso 2min</button>
     </div>
     <div class="pk-timer" id="pkRest" style="display:none;color:#ffb703"></div>
   </div>
   ${a.exs.map((e,ei)=>{
     const ult=pkUltimaCarga(a.aluno,e.n);
     const dorMax=Math.max(0,...e.sets.map(s=>pkNum(s.dor)));
     return `<div class="pk-ex">
       <h4>${ei+1}. ${esc(e.n)}</h4>
       <span class="scheme">${esc(e.scheme||"")}${e.g?" · "+esc(e.g):""}</span>
       ${ult?`<small style="display:block;color:#bbb;margin-top:3px">Última carga registrada: <b style="color:#fff">${ult.carga} kg</b> em ${pkFmtData(ult.data)}</small>`:""}
       <div class="pk-sethead"><span>Série</span><span>Carga kg</span><span>Reps</span><span>Esforço</span><span>Dor</span><span>Feita</span></div>
       ${e.sets.map((s,si)=>`<div class="pk-set">
         <span class="n">${si+1}</span>
         <input inputmode="decimal" placeholder="kg" value="${esc(s.carga)}" data-pk-set="${ei}:${si}:carga" aria-label="Carga série ${si+1}">
         <input inputmode="numeric" placeholder="reps" value="${esc(s.reps)}" data-pk-set="${ei}:${si}:reps" aria-label="Repetições série ${si+1}">
         <input inputmode="numeric" placeholder="0–10" value="${esc(s.esforco)}" data-pk-set="${ei}:${si}:esforco" aria-label="Esforço série ${si+1}">
         <input inputmode="numeric" placeholder="0–10" value="${esc(s.dor)}" data-pk-set="${ei}:${si}:dor" aria-label="Dor série ${si+1}">
         <label><input type="checkbox" ${s.done?"checked":""} data-pk-set="${ei}:${si}:done" aria-label="Série ${si+1} feita"></label>
       </div>`).join("")}
       ${dorMax>=7?'<div class="pk-warn">⛔ Dor '+dorMax+'/10 registrada: pare este exercício e avise o professor.</div>'
         :dorMax>=4?'<div class="pk-warn">⚠️ Dor '+dorMax+'/10: reduza a carga, confira a técnica e avise o professor.</div>':""}
       <div class="pk-btns"><button data-pk="add-serie" data-ex="${ei}">➕ Série</button>
       <button data-pk="tirar-serie" data-ex="${ei}">➖ Série</button></div>
     </div>`}).join("")}
   <label>Observação do treino</label>
   <textarea id="pkObsTreino" placeholder="Ex.: dormiu mal, joelho ok, aumentou no leg press…">${esc(a.obs||"")}</textarea>
   <button class="btn green" data-pk="finalizar">✔ Finalizar e salvar treino</button>
   <button class="btn dark" data-pk="descartar">🗑️ Descartar treino em andamento</button>`;
  pkTickTimers();
}
function pkRenderHistorico(){
  const aluno=pkAluno();
  const lista=[...pk.sessions].filter(s=>!aluno||pkKey(s.aluno)===pkKey(aluno))
    .sort((a,b)=>String(b.data).localeCompare(String(a.data))).slice(0,10);
  pk$("pkHistorico").innerHTML=lista.length?lista.map(s=>{
    const vol=(s.exs||[]).reduce((t,e)=>t+pkVolumeEx(e.sets),0);
    const feitas=(s.exs||[]).reduce((t,e)=>t+(e.sets||[]).filter(x=>x.done).length,0);
    return `<div class="pk-item"><b>${pkFmtData(s.data)} — ${esc(s.aluno)}</b> ${s.demo?'<span class="pk-tag pendente">fictício</span>':""}
     <small>${esc(s.diaNome||"Treino")} · ${feitas} séries · volume ${Math.round(vol).toLocaleString("pt-BR")} kg${s.durMin?" · "+s.durMin+" min":""}</small>
     <small>${(s.exs||[]).map(e=>esc(e.n)).join(" · ")}</small>
     ${s.obs?`<small>📝 ${esc(s.obs)}</small>`:""}
     <div class="pk-btns"><button data-pk="progressao" data-id="${s.id}">📈 Ver progressão sugerida</button>
     <button data-pk="apagar-sessao" data-id="${s.id}">🗑️ Apagar</button></div>
     <div id="pkProg-${s.id}"></div></div>`}).join("")
   :'<p class="sub">Nenhum treino registrado ainda'+(aluno?" para "+esc(aluno):"")+'. Toque em “Treinar agora”.</p>';
}

function pkDelta(atual,anterior,unidade,inverso){
  if(atual==null||anterior==null||atual===""||anterior==="")return"";
  const d=+(pkNum(atual)-pkNum(anterior)).toFixed(1);
  if(!d)return" (= igual ao anterior)";
  return ` (${d>0?"+":""}${String(d).replace(".",",")} ${unidade} vs. anterior)`;
}
function pkRenderEvolucao(){
  const aluno=pkAluno(),k=pkKey(aluno);
  const cks=[...pk.checkins].filter(c=>pkKey(c.aluno)===k).sort((a,b)=>String(b.data).localeCompare(String(a.data)));
  const ses=pk.sessions.filter(s=>pkKey(s.aluno)===k);
  const avs=[...pk.assessments].filter(c=>pkKey(c.aluno)===k).sort((a,b)=>String(b.data).localeCompare(String(a.data)));
  pk$("pkEvoResumo").innerHTML=!aluno?'<div class="note">Escolha ou digite o aluno.</div>':`
   <div class="pk-grid">
     <div class="pk-stat"><b>${ses.length}</b><small>treinos registrados</small></div>
     <div class="pk-stat"><b>${cks.length?esc(cks[0].peso||"—")+" kg":"—"}</b><small>peso no último check-in${cks.length?"<br>"+pkFmtData(cks[0].data):""}</small></div>
     <div class="pk-stat"><b>${cks.length?esc(cks[0].cintura||"—")+" cm":"—"}</b><small>cintura no último check-in</small></div>
     <div class="pk-stat"><b>${avs.length&&avs[0].imc?avs[0].imc:"—"}</b><small>IMC na última avaliação${avs.length?"<br>"+pkFmtData(avs[0].data):""}</small></div>
   </div>`;
  /* gráfico simples de peso (barras) */
  const pesos=cks.filter(c=>pkNum(c.peso)>0).slice(0,8).reverse();
  const graf=pesos.length>1?(()=>{const vals=pesos.map(c=>pkNum(c.peso)),min=Math.min(...vals),max=Math.max(...vals),amp=Math.max(1,max-min);
    return `<div class="pk-item"><b>Peso nos check-ins</b><div style="display:flex;align-items:flex-end;gap:6px;height:90px;margin-top:10px">
    ${pesos.map(c=>`<div style="flex:1;text-align:center"><div style="background:linear-gradient(180deg,#ef233c,#7f1d1d);border-radius:6px 6px 0 0;height:${20+Math.round((pkNum(c.peso)-min)/amp*55)}px"></div>
    <small>${esc(c.peso)}<br>${pkFmtData(c.data).slice(0,5)}</small></div>`).join("")}</div></div>`})():"";
  pk$("pkCheckins").innerHTML=graf+(cks.length?cks.slice(0,8).map((c,i)=>`
   <div class="pk-item"><b>${pkFmtData(c.data)} — check-in</b> ${c.demo?'<span class="pk-tag pendente">fictício</span>':""}
    <small>Peso: ${esc(c.peso||"—")} kg${pkDelta(c.peso,cks[i+1]&&cks[i+1].peso,"kg",true)} · Cintura: ${esc(c.cintura||"—")} cm${pkDelta(c.cintura,cks[i+1]&&cks[i+1].cintura,"cm",true)}</small>
    <small>Energia ${esc(c.energia||"—")}/10 · Sono ${esc(c.sono||"—")}/10 · Adesão ${esc(c.adesao||"—")}/10</small>
    ${c.obs?`<small>📝 ${esc(c.obs)}</small>`:""}
    <div class="pk-btns"><button data-pk="apagar-checkin" data-id="${c.id}">🗑️ Apagar</button></div></div>`).join("")
   :'<p class="sub">Nenhum check-in ainda para este aluno.</p>');
  /* cargas por exercício: primeira x maior x última */
  const porEx=new Map();
  [...ses].sort((a,b)=>String(a.data).localeCompare(String(b.data))).forEach(s=>(s.exs||[]).forEach(e=>{
    const cargas=(e.sets||[]).filter(x=>x.done).map(x=>pkNum(x.carga)).filter(x=>x>0);
    if(!cargas.length)return;const carga=Math.max(...cargas);
    if(!porEx.has(pkKey(e.n)))porEx.set(pkKey(e.n),{n:e.n,primeira:carga,primeiraData:s.data,maior:carga,ultima:carga,ultimaData:s.data,vezes:0});
    const r=porEx.get(pkKey(e.n));r.maior=Math.max(r.maior,carga);r.ultima=carga;r.ultimaData=s.data;r.vezes++;
  }));
  const cargas=[...porEx.values()].sort((a,b)=>b.vezes-a.vezes);
  pk$("pkCargas").innerHTML=cargas.length?cargas.map(r=>`
   <div class="pk-item"><b>${esc(r.n)}</b>
    <small>Começou ${r.primeira} kg (${pkFmtData(r.primeiraData)}) → última ${r.ultima} kg (${pkFmtData(r.ultimaData)}) · recorde ${r.maior} kg · ${r.vezes} treino(s)${pkDelta(r.ultima,r.primeira,"kg",false)}</small></div>`).join("")
   :'<p class="sub">Registre treinos com carga na tela “Treinar agora” para ver a evolução aqui.</p>';
  /* sumidos */
  if(document.activeElement!==pk$("pkSumidoDias"))pk$("pkSumidoDias").value=pk.sumidoDias||7;
  const sumidos=pkSumidos(pkAlunosConhecidos(),pk.sessions,pk.checkins,pk.sumidoDias||7);
  pk$("pkSumidos").innerHTML=sumidos.length?sumidos.map(s=>`
   <div class="pk-item"><b>👀 ${esc(s.nome)}</b>
    <small>${s.ultimo?"Último treino/check-in: "+pkFmtData(s.ultimo)+" — há "+s.dias+" dia(s)":"Nenhum treino/check-in registrado ainda"}</small>
    <div class="pk-btns"><button class="green" data-pk="whats-sumido" data-aluno="${esc(s.nome)}">💬 Chamar no WhatsApp</button></div></div>`).join("")
   :'<div class="pk-good">✅ Ninguém sumido no prazo escolhido.</div>';
  /* avaliações */
  pk$("pkAvaliacoes").innerHTML=avs.length?avs.slice(0,6).map((a,i)=>{
    const vencida=a.proxima&&a.proxima<pkToday();
    return `<div class="pk-item"><b>${pkFmtData(a.data)} — avaliação</b> ${a.demo?'<span class="pk-tag pendente">fictício</span>':""}
    ${vencida?'<span class="pk-tag atrasado">reavaliação vencida</span>':""}
    <small>Peso ${esc(a.peso||"—")} kg${pkDelta(a.peso,avs[i+1]&&avs[i+1].peso,"kg",true)} · Altura ${esc(a.altura||"—")} cm · IMC ${a.imc||"—"}</small>
    <small>Cintura ${esc(a.cintura||"—")} cm${pkDelta(a.cintura,avs[i+1]&&avs[i+1].cintura,"cm",true)} · Quadril ${esc(a.quadril||"—")} cm · Braço ${esc(a.braco||"—")} cm · Coxa ${esc(a.coxa||"—")} cm</small>
    ${a.proxima?`<small>Próxima avaliação: <b style="color:#fff">${pkFmtData(a.proxima)}</b></small>`:""}
    ${a.obs?`<small>📝 ${esc(a.obs)}</small>`:""}
    <div class="pk-btns"><button class="green" data-pk="whats-avaliacao" data-aluno="${esc(a.aluno)}" data-data="${esc(a.proxima||"")}">💬 Chamar p/ reavaliar</button>
    <button data-pk="apagar-avaliacao" data-id="${a.id}">🗑️ Apagar</button></div></div>`}).join("")
   :'<p class="sub">Nenhuma avaliação registrada para este aluno.</p>';
}
function pkRenderAgenda(){
  const hoje=pkToday();
  const comps=[...pk.appointments].sort((a,b)=>(a.data+a.hora).localeCompare(b.data+b.hora));
  const proximos=comps.filter(c=>c.status!=="cancelado"&&(c.data>=hoje||c.status==="agendado"));
  pk$("pkCompromissos").innerHTML=proximos.length?proximos.slice(0,20).map(c=>`
   <div class="pk-item"><b>${pkFmtData(c.data)}${c.hora?" às "+esc(c.hora):""} — ${esc(c.aluno)}</b>
    <span class="pk-tag ${c.status==="feito"?"feito":c.status==="cancelado"?"cancelado":"pendente"}">${esc(c.status||"agendado")}</span>
    ${c.demo?'<span class="pk-tag pendente">fictício</span>':""}
    <small>${esc(c.tipo||"Compromisso")}${c.obs?" · "+esc(c.obs):""}</small>
    <div class="pk-btns">
      <button class="green" data-pk="whats-lembrete" data-id="${c.id}">💬 Lembrete</button>
      ${c.status!=="feito"?`<button data-pk="comp-feito" data-id="${c.id}">✔ Feito</button>`:""}
      ${c.status!=="cancelado"?`<button data-pk="comp-cancelar" data-id="${c.id}">✖ Cancelar</button>`:""}
      <button data-pk="comp-apagar" data-id="${c.id}">🗑️</button>
    </div></div>`).join("")
   :'<p class="sub">Nenhum compromisso agendado.</p>';
  const mes=hoje.slice(0,7);
  const pend=pk.charges.filter(c=>pkStatusCobranca(c)==="pendente"||pkStatusCobranca(c)==="vence-hoje");
  const atr=pk.charges.filter(c=>pkStatusCobranca(c)==="atrasado");
  const recebido=pk.charges.filter(c=>c.status==="pago"&&String(c.pagoEm||"").slice(0,7)===mes);
  const soma=l=>l.reduce((t,c)=>t+pkNum(c.valor),0);
  pk$("pkCobrancaResumo").innerHTML=`
   <div class="pk-grid">
     <div class="pk-stat"><b>${pkMoney(soma(pend))}</b><small>a receber (${pend.length})</small></div>
     <div class="pk-stat"><b>${pkMoney(soma(atr))}</b><small>atrasado (${atr.length})</small></div>
     <div class="pk-stat"><b>${pkMoney(soma(recebido))}</b><small>recebido neste mês (${recebido.length})</small></div>
   </div>`;
  const lista=[...pk.charges].sort((a,b)=>String(a.vencimento).localeCompare(String(b.vencimento)));
  pk$("pkCobrancas").innerHTML=lista.length?lista.slice(0,30).map(c=>{
    const st=pkStatusCobranca(c);
    return `<div class="pk-item"><b>${esc(c.aluno)} — ${pkMoney(c.valor)}</b>
     <span class="pk-tag ${st}">${st==="vence-hoje"?"vence hoje":st}</span>
     ${c.demo?'<span class="pk-tag pendente">fictício</span>':""}
     <small>Vencimento: ${pkFmtData(c.vencimento)}${c.obs?" · "+esc(c.obs):""}${c.status==="pago"&&c.pagoEm?" · pago em "+pkFmtData(c.pagoEm):""}</small>
     <div class="pk-btns">
       ${c.status!=="pago"?`<button class="green" data-pk="whats-cobranca" data-id="${c.id}">💬 Cobrar no WhatsApp</button>
       <button data-pk="cobranca-paga" data-id="${c.id}">✔ Marcar pago</button>`
       :`<button data-pk="cobranca-desfazer" data-id="${c.id}">↩️ Desfazer pago</button>`}
       <button data-pk="cobranca-apagar" data-id="${c.id}">🗑️</button>
     </div></div>`}).join("")
   :'<p class="sub">Nenhuma cobrança registrada.</p>';
  /* modelos */
  const tpls=pk.templates&&pk.templates.length?pk.templates:PK_MODELOS_PADRAO;
  const sel=pk$("pkTplSel"),atual=sel.value;
  sel.innerHTML=tpls.map(t=>`<option value="${esc(t.id)}">${esc(t.nome)}</option>`).join("");
  if(tpls.some(t=>t.id===atual))sel.value=atual;
  if(document.activeElement!==pk$("pkTplTexto"))
    pk$("pkTplTexto").value=(tpls.find(t=>t.id===sel.value)||tpls[0]||{}).texto||"";
  /* página pública */
  const pub=pk.publicPage||{};
  const setIf=(id,v)=>{if(document.activeElement!==pk$(id))pk$(id).value=v||""};
  setIf("pkPubTitulo",pub.titulo);setIf("pkPubChamada",pub.chamada);setIf("pkPubServicos",pub.servicos);
  setIf("pkPubHorarios",pub.horarios);setIf("pkPubWhats",pub.whats);setIf("pkPubInsta",pub.instagram);
  pkRenderPublica();
}
function pkPublicaDados(){
  const pub=pk.publicPage||{};
  return{titulo:pub.titulo||"Jailson Silva — Personal Trainer",
    chamada:pub.chamada||"Força, segurança e constância.",
    servicos:pub.servicos||"Treino acompanhado\nFicha de treino personalizada\nAvaliação física e evolução",
    horarios:pub.horarios||"",whats:pub.whats||"",instagram:pub.instagram||""};
}
function pkRenderPublica(){
  const p=pkPublicaDados();
  pk$("pkPublica").innerHTML=`<div class="pk-public">
    <img src="logo-branca.jpg" alt="Jailson Silva Personal Trainer">
    <div class="slog">Força, segurança e constância.</div>
    <h3>${esc(p.titulo)}</h3>
    <p style="text-align:center"><b>${esc(p.chamada)}</b><br>CREF 8406-G/MA</p>
    <p>${esc(p.servicos).split("\n").filter(Boolean).map(l=>"✅ "+l).join("<br>")}</p>
    ${p.horarios?`<p>🕐 ${esc(p.horarios)}</p>`:""}
    ${p.whats?`<p>💬 WhatsApp: ${esc(p.whats)}</p>`:""}
    ${p.instagram?`<p>📷 Instagram: ${esc(p.instagram)}</p>`:""}
    <p style="text-align:center;color:#777;font-size:12px">Prévia interna — ainda não publicada</p>
  </div>`;
}
function pkPublicaTexto(){
  const p=pkPublicaDados();
  return [p.titulo,"Força, segurança e constância. · CREF 8406-G/MA",p.chamada,"",
    p.servicos.split("\n").filter(Boolean).map(l=>"✅ "+l).join("\n"),
    p.horarios?"🕐 "+p.horarios:"",p.whats?"💬 WhatsApp: "+p.whats:"",
    p.instagram?"📷 Instagram: "+p.instagram:""].filter(x=>x!=="").join("\n");
}
function pkRenderAll(){pkRenderAlunos();pkRenderNet();pkRenderMeta();pkRenderDiaPlano();pkRenderAtivo();pkRenderHistorico();pkRenderEvolucao();pkRenderAgenda()}

/* ---------- timers (treino + descanso) ---------- */
let pkRestEnd=0;
function pkFmtSeg(s){s=Math.max(0,Math.ceil(s));return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function pkTickTimers(){
  const el=pk$("pkElapsed");
  if(el&&pk.activeSession&&pk.activeSession.inicioEm)
    el.textContent=pkFmtSeg((Date.now()-pk.activeSession.inicioEm)/1000);
  const r=pk$("pkRest");
  if(r&&pkRestEnd){
    const falta=(pkRestEnd-Date.now())/1000;
    if(falta<=0){r.textContent="🔔 Descanso acabou — próxima série!";pkRestEnd=0;
      try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}
    else r.textContent="⏱️ "+pkFmtSeg(falta);
  }
}
setInterval(pkTickTimers,1000);

/* ---------- ações ---------- */
function pkExigirAluno(){
  let aluno=pkAluno();
  if(!aluno){try{aluno=(typeof student!=="undefined"&&student.nome)||""}catch(e){}}
  if(aluno&&!pk.alunoAtual){pk.alunoAtual=aluno;pkSave()}
  if(!aluno){toast("Escolha ou digite o nome do aluno primeiro");return null}
  return aluno;
}
function pkIniciarTreino(){
  const aluno=pkExigirAluno();if(!aluno)return;
  if(pk.activeSession&&!confirm("Já existe um treino em andamento de "+pk.activeSession.aluno+". Descartar e começar outro?"))return;
  const fonte=pk$("pkFonte").value;let exs=[],diaNome="";
  if(fonte==="casa"){
    let home=[];try{home=typeof homeData!=="undefined"?homeData:[]}catch(e){}
    if(!home.length){toast("Gere o treino em casa na etapa 6 primeiro");pkAtiva=null;go(5);return}
    exs=home.map(e=>({n:e.n,g:e.g||"",...pkSetsPadrao(e)}));diaNome="Treino em casa";
  }else{
    let plano=[];try{plano=typeof planData!=="undefined"?planData:[]}catch(e){}
    if(!plano.length){toast("Gere o plano na etapa 4 primeiro — depois volte aqui");pkAtiva=null;go(3);return}
    const d=plano[+pk$("pkDiaPlano").value||0]||plano[0];
    exs=d.exs.map(e=>({n:e.n,g:e.g||"",...pkSetsPadrao(e)}));
    try{diaNome=(typeof WEEK!=="undefined"?WEEK[d.weekday][0]+" — ":"")+"Treino "+d.name}catch(e){diaNome="Treino "+d.name}
  }
  /* pré-preenche a carga com a última registrada do exercício (editável) */
  exs.forEach(e=>{const ult=pkUltimaCarga(aluno,e.n);if(ult)e.sets.forEach(s=>s.carga=String(ult.carga))});
  pk.activeSession={id:pkId(),aluno,whats:pkWhatsDe(aluno),data:pkToday(),diaNome,exs,obs:"",inicioEm:Date.now()};
  pkSave();pkRenderAll();toast("▶️ Treino iniciado — bom treino, "+pkPrimeiroNome(aluno)+"!");
  pkSessao.scrollIntoView({behavior:"smooth"});
}
function pkFinalizarTreino(){
  const a=pk.activeSession;if(!a)return;
  const feitas=a.exs.reduce((t,e)=>t+e.sets.filter(s=>s.done).length,0);
  if(!feitas&&!confirm("Nenhuma série marcada como feita. Salvar assim mesmo?"))return;
  a.obs=(pk$("pkObsTreino")||{}).value||a.obs||"";
  a.durMin=a.inicioEm?Math.max(1,Math.round((Date.now()-a.inicioEm)/60000)):null;
  a.concluidoEm=new Date().toISOString();
  pk.sessions.unshift(a);pk.activeSession=null;pkSave();pkRenderAll();
  const m=pkMetaSemana(pk.sessions,a.aluno,pkGoal(a.aluno).metaSemana);
  toast("✔ Treino salvo! Semana: "+m.feitos+"/"+m.meta+(m.batida?" — meta batida 🎉":""));
  const box=pk$("pkProg-"+a.id);
  if(box){box.innerHTML=pkProgressaoHTML(a);box.scrollIntoView({behavior:"smooth"})}
}
function pkProgressaoHTML(s){
  return '<div class="pk-good"><b>📈 Progressão sugerida para a próxima vez</b><br>'+
   (s.exs||[]).map(e=>"<b>"+esc(e.n)+":</b> "+esc(pkProgressao(e.sets).texto)).join("<br>")+"</div>";
}
function pkDemo(){
  const nome="Aluno Fictício (teste)";
  if(pk.sessions.some(s=>s.demo)){toast("Aluno fictício já carregado — apague na tela Agenda para recomeçar o teste");return}
  const hoje=pkToday();
  const mkSets=(carga,reps,rpe,dor)=>[0,1,2].map(()=>({carga:String(carga),reps:String(reps),esforco:String(rpe),dor:String(dor),done:true}));
  const sessao=(diasAtras,cargaLeg,cargaSupino)=>({id:pkId(),aluno:nome,whats:"",demo:true,
    data:pkAddDays(hoje,-diasAtras),diaNome:"Treino A (fictício)",durMin:55,obs:"Registro fictício de teste",
    exs:[{n:"Leg press 45°",g:"Pernas",scheme:"3 × 10–12",sets:mkSets(cargaLeg,12,7,1)},
         {n:"Supino reto com halteres",g:"Peito",scheme:"3 × 10–12",sets:mkSets(cargaSupino,10,8,0)}]});
  /* 3 treinos/semana nas últimas 2 semanas + 2 nesta: meta e streak visíveis */
  const iniSemana=pkWeekStart(hoje);
  const datas=[0,2,7,9,11,14,16,18].map(n=>pkAddDays(iniSemana,-n)).filter(d=>d<=hoje);
  pk.sessions.push(...datas.map((d,i)=>{const ordem=datas.length-1-i; /* mais antigo = menor carga */
    const s=sessao(0,80+ordem*2.5,14+ordem);s.data=d;return s}));
  pk.checkins.push(
    {id:pkId(),aluno:nome,demo:true,data:pkAddDays(hoje,-14),peso:"80",cintura:"92",energia:"6",sono:"6",adesao:"7",obs:"Check-in fictício"},
    {id:pkId(),aluno:nome,demo:true,data:pkAddDays(hoje,-7),peso:"79,2",cintura:"90",energia:"7",sono:"7",adesao:"8",obs:"Check-in fictício"},
    {id:pkId(),aluno:nome,demo:true,data:hoje,peso:"78,5",cintura:"88",energia:"8",sono:"8",adesao:"9",obs:"Check-in fictício"});
  pk.assessments.push({id:pkId(),aluno:nome,demo:true,data:pkAddDays(hoje,-30),peso:"81",altura:"175",
    imc:pkIMC(81,175),cintura:"94",quadril:"102",braco:"34",coxa:"56",proxima:pkAddDays(hoje,7),obs:"Avaliação fictícia"});
  pk.appointments.push({id:pkId(),aluno:nome,demo:true,data:pkAddDays(hoje,1),hora:"07:00",
    tipo:"Treino acompanhado",status:"agendado",obs:"Compromisso fictício"});
  pk.charges.push({id:pkId(),aluno:nome,demo:true,valor:"150",vencimento:pkAddDays(hoje,3),
    status:"pendente",obs:"Mensalidade fictícia"});
  pk.goals[pkKey(nome)]={metaSemana:3,metaTexto:"não faltar seg/qua/sex (fictício)"};
  pk.alunoAtual=nome;pkSave();pkRenderAll();
  toast("🧪 Aluno fictício carregado: veja meta/streak, evolução, agenda e cobrança");
}
function pkApagarDemo(){
  const antes=pk.sessions.length+pk.checkins.length+pk.assessments.length+pk.appointments.length+pk.charges.length;
  ["sessions","checkins","assessments","appointments","charges"].forEach(k=>pk[k]=pk[k].filter(x=>!x.demo));
  if(pkKey(pk.alunoAtual)===pkKey("Aluno Fictício (teste)"))pk.alunoAtual="";
  delete pk.goals[pkKey("Aluno Fictício (teste)")];
  pkSave();pkRenderAll();
  toast(antes?"🧪 Dados fictícios apagados":"Nenhum dado fictício para apagar");
}
document.addEventListener("click",ev=>{
  const b=ev.target.closest("[data-pk]");if(!b)return;
  const acao=b.dataset.pk;
  const aluno=()=>pkExigirAluno();
  if(acao==="usar-aluno"){
    const sel=pk$(b.dataset.sel),novo=pk$(b.dataset.sel+"Novo");
    const nome=(novo.value||sel.value||"").trim();
    if(!nome){toast("Digite o nome do aluno");return}
    pk.alunoAtual=nome;novo.value="";pkSave();pkRenderAll();toast("Aluno selecionado: "+nome);
  }
  else if(acao==="salvar-meta"){const n=aluno();if(!n)return;
    pk.goals[pkKey(n)]={metaSemana:Math.min(7,Math.max(1,pkNum(pk$("pkMetaSemana").value)||3)),metaTexto:pk$("pkMetaTexto").value.trim()};
    pkSave();pkRenderAll();toast("🎯 Meta salva para "+n)}
  else if(acao==="iniciar")pkIniciarTreino();
  else if(acao==="demo")pkDemo();
  else if(acao==="apagar-demo")pkApagarDemo();
  else if(acao==="finalizar")pkFinalizarTreino();
  else if(acao==="descartar"){if(confirm("Descartar o treino em andamento sem salvar?")){pk.activeSession=null;pkSave();pkRenderAll()}}
  else if(acao==="descanso"){pkRestEnd=Date.now()+ (+b.dataset.seg)*1000;const r=pk$("pkRest");if(r)r.style.display="block";pkTickTimers()}
  else if(acao==="add-serie"||acao==="tirar-serie"){
    const e=pk.activeSession&&pk.activeSession.exs[+b.dataset.ex];if(!e)return;
    if(acao==="add-serie"){const ult=e.sets[e.sets.length-1]||{};e.sets.push({carga:ult.carga||"",reps:"",esforco:"",dor:"",done:false})}
    else if(e.sets.length>1)e.sets.pop();
    pkSave();pkRenderAtivo();pkRenderHistorico();
  }
  else if(acao==="progressao"){const s=pk.sessions.find(x=>x.id===b.dataset.id);const box=pk$("pkProg-"+b.dataset.id);
    if(s&&box)box.innerHTML=box.innerHTML?"":pkProgressaoHTML(s)}
  else if(acao==="apagar-sessao"){if(confirm("Apagar este treino registrado?")){pk.sessions=pk.sessions.filter(x=>x.id!==b.dataset.id);pkSave();pkRenderAll()}}
  else if(acao==="salvar-checkin"){const n=aluno();if(!n)return;
    pk.checkins.unshift({id:pkId(),aluno:n,data:pk$("pkCkData").value||pkToday(),peso:pk$("pkCkPeso").value.trim(),
      cintura:pk$("pkCkCintura").value.trim(),energia:pk$("pkCkEnergia").value.trim(),sono:pk$("pkCkSono").value.trim(),
      adesao:pk$("pkCkAdesao").value.trim(),obs:pk$("pkCkObs").value.trim()});
    pkSave();pkRenderAll();toast("✅ Check-in salvo")}
  else if(acao==="apagar-checkin"){if(confirm("Apagar este check-in?")){pk.checkins=pk.checkins.filter(x=>x.id!==b.dataset.id);pkSave();pkRenderAll()}}
  else if(acao==="salvar-sumido"){pk.sumidoDias=Math.max(1,pkNum(pk$("pkSumidoDias").value)||7);pkSave();pkRenderEvolucao();toast("👀 Prazo de sumido: "+pk.sumidoDias+" dia(s)")}
  else if(acao==="whats-sumido")pkAbrirWhats(b.dataset.aluno,pkPreencherModelo(pkModelo("sumido").texto,{nome:pkPrimeiroNome(b.dataset.aluno)}));
  else if(acao==="salvar-avaliacao"){const n=aluno();if(!n)return;
    const peso=pk$("pkAvPeso").value.trim(),altura=pk$("pkAvAltura").value.trim();
    pk.assessments.unshift({id:pkId(),aluno:n,data:pk$("pkAvData").value||pkToday(),peso,altura,imc:pkIMC(peso,altura),
      cintura:pk$("pkAvCintura").value.trim(),quadril:pk$("pkAvQuadril").value.trim(),braco:pk$("pkAvBraco").value.trim(),
      coxa:pk$("pkAvCoxa").value.trim(),proxima:pk$("pkAvProxima").value,obs:pk$("pkAvObs").value.trim()});
    pkSave();pkRenderAll();toast("📏 Avaliação salva"+(pkIMC(peso,altura)?" · IMC "+pkIMC(peso,altura):""))}
  else if(acao==="apagar-avaliacao"){if(confirm("Apagar esta avaliação?")){pk.assessments=pk.assessments.filter(x=>x.id!==b.dataset.id);pkSave();pkRenderAll()}}
  else if(acao==="whats-avaliacao")pkAbrirWhats(b.dataset.aluno,pkPreencherModelo(pkModelo("avaliacao").texto,
    {nome:pkPrimeiroNome(b.dataset.aluno),data:b.dataset.data?pkFmtData(b.dataset.data):""}));
  else if(acao==="salvar-compromisso"){const n=aluno();if(!n)return;
    if(!pk$("pkAgData").value){toast("Escolha a data do compromisso");return}
    pk.appointments.push({id:pkId(),aluno:n,whats:pkWhatsDe(n),data:pk$("pkAgData").value,hora:pk$("pkAgHora").value,
      tipo:pk$("pkAgTipo").value,obs:pk$("pkAgObs").value.trim(),status:"agendado"});
    pkSave();pkRenderAll();toast("🗓️ Compromisso agendado")}
  else if(acao==="comp-feito"||acao==="comp-cancelar"){
    const c=pk.appointments.find(x=>x.id===b.dataset.id);if(c)c.status=acao==="comp-feito"?"feito":"cancelado";
    pkSave();pkRenderAgenda()}
  else if(acao==="comp-apagar"){if(confirm("Apagar este compromisso?")){pk.appointments=pk.appointments.filter(x=>x.id!==b.dataset.id);pkSave();pkRenderAgenda()}}
  else if(acao==="whats-lembrete"){const c=pk.appointments.find(x=>x.id===b.dataset.id);if(!c)return;
    pkAbrirWhats(c.aluno,pkPreencherModelo(pkModelo("lembrete").texto,
      {nome:pkPrimeiroNome(c.aluno),data:pkFmtData(c.data),hora:c.hora||""}))}
  else if(acao==="salvar-cobranca"){const n=aluno();if(!n)return;
    if(!(pkNum(pk$("pkCbValor").value)>0)){toast("Informe o valor da cobrança");return}
    if(!pk$("pkCbVenc").value){toast("Escolha o vencimento");return}
    pk.charges.push({id:pkId(),aluno:n,whats:pkWhatsDe(n),valor:pk$("pkCbValor").value.trim(),
      vencimento:pk$("pkCbVenc").value,obs:pk$("pkCbObs").value.trim(),status:"pendente"});
    pkSave();pkRenderAll();toast("💰 Cobrança registrada (manual)")}
  else if(acao==="cobranca-paga"){const c=pk.charges.find(x=>x.id===b.dataset.id);
    if(c){c.status="pago";c.pagoEm=pkToday()}pkSave();pkRenderAgenda();toast("✔ Cobrança marcada como paga")}
  else if(acao==="cobranca-desfazer"){const c=pk.charges.find(x=>x.id===b.dataset.id);
    if(c){c.status="pendente";delete c.pagoEm}pkSave();pkRenderAgenda()}
  else if(acao==="cobranca-apagar"){if(confirm("Apagar esta cobrança?")){pk.charges=pk.charges.filter(x=>x.id!==b.dataset.id);pkSave();pkRenderAgenda()}}
  else if(acao==="whats-cobranca"){const c=pk.charges.find(x=>x.id===b.dataset.id);if(!c)return;
    pkAbrirWhats(c.aluno,pkPreencherModelo(pkModelo("cobranca").texto,
      {nome:pkPrimeiroNome(c.aluno),valor:pkMoney(c.valor),data:pkFmtData(c.vencimento)}))}
  else if(acao==="salvar-modelo"){
    if(!pk.templates||!pk.templates.length)pk.templates=PK_MODELOS_PADRAO.map(t=>({...t}));
    const t=pk.templates.find(x=>x.id===pk$("pkTplSel").value);
    if(t)t.texto=pk$("pkTplTexto").value;
    pkSave();toast("✉️ Modelo salvo")}
  else if(acao==="restaurar-modelos"){if(confirm("Restaurar os modelos padrão? Suas edições serão perdidas.")){
    pk.templates=null;pkSave();pkRenderAgenda();toast("↩️ Modelos restaurados")}}
  else if(acao==="copiar-modelo"){
    const n=pkAluno()||"aluno";
    const texto=pkPreencherModelo(pk$("pkTplTexto").value,{nome:pkPrimeiroNome(n),valor:pkMoney(pk$("pkCbValor").value||0),
      data:pkFmtData(pk$("pkAgData").value||pk$("pkCbVenc").value||pkToday()),hora:pk$("pkAgHora").value||""});
    navigator.clipboard&&navigator.clipboard.writeText(texto).then(()=>toast("📋 Modelo copiado"),()=>toast("Não foi possível copiar"))}
  else if(acao==="salvar-publica"){
    pk.publicPage={titulo:pk$("pkPubTitulo").value.trim(),chamada:pk$("pkPubChamada").value.trim(),
      servicos:pk$("pkPubServicos").value.trim(),horarios:pk$("pkPubHorarios").value.trim(),
      whats:pk$("pkPubWhats").value.trim(),instagram:pk$("pkPubInsta").value.trim()};
    pkSave();pkRenderPublica();toast("🌐 Prévia atualizada (nada publicado)")}
  else if(acao==="copiar-publica"){
    navigator.clipboard&&navigator.clipboard.writeText(pkPublicaTexto()).then(()=>toast("📋 Texto de divulgação copiado"),()=>toast("Não foi possível copiar"))}
  else if(acao==="compartilhar-publica"){
    if(navigator.share)navigator.share({title:"Jailson Silva Personal Trainer",text:pkPublicaTexto()}).catch(()=>{});
    else toast("Compartilhamento não disponível aqui — use Copiar")}
  else if(acao==="exportar"){
    const blob=new Blob([JSON.stringify({app:"jailson-treino-pacotes",versao:1,exportadoEm:new Date().toISOString(),dados:pk},null,2)],{type:"application/json"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download="jailson-treino-backup-"+pkToday()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    toast("⬇️ Backup exportado")}
  else if(acao==="importar")pk$("pkImportFile").click();
});
/* registro por série: salva a cada toque, sem redesenhar (não perde o foco no celular) */
document.addEventListener("input",ev=>{
  if(ev.target.id==="pkObsTreino"&&pk.activeSession){pk.activeSession.obs=ev.target.value;pkSave();return}
  const inp=ev.target.closest("[data-pk-set]");if(!inp||!pk.activeSession)return;
  const [ei,si,campo]=inp.dataset.pkSet.split(":");
  const s=pk.activeSession.exs[+ei]&&pk.activeSession.exs[+ei].sets[+si];if(!s)return;
  s[campo]=campo==="done"?inp.checked:inp.value;
  pkSave();
  if(campo==="done"||campo==="dor")pkRenderAtivo();
});
document.addEventListener("change",ev=>{
  if(ev.target.classList&&ev.target.classList.contains("pk-aluno-sel")){
    pk.alunoAtual=ev.target.value;pkSave();pkRenderAll();return;
  }
  if(ev.target.id==="pkTplSel"){pk$("pkTplTexto").value=pkModelo(ev.target.value).texto||"";return}
  if(ev.target.id==="pkImportFile"){
    const f=ev.target.files&&ev.target.files[0];if(!f)return;
    f.text().then(txt=>{
      const obj=JSON.parse(txt);const dados=obj&&obj.dados?obj.dados:obj;
      if(!dados||!Array.isArray(dados.sessions))throw new Error("formato");
      if(!confirm("Importar substitui os dados dos Pacotes 2–4 neste aparelho. Continuar?"))return;
      pk={...PK_VAZIO(),...dados};pkSave();pkRenderAll();toast("⬆️ Backup importado");
    }).catch(()=>toast("Arquivo de backup inválido"));
    ev.target.value="";
  }
});
addEventListener("online",pkRenderNet);addEventListener("offline",pkRenderNet);

/* ---------- navegação: telas 8/9/10 ao lado das 1–7, sem quebrar o fluxo ---------- */
let pkAtiva=null; /* 7,8,9 = índices das telas novas */
const pkScreens=[pkSessao,pkEvolucao,pkAgenda];
const pkTitulos=["8 · ▶️ Treinar","9 · 📈 Evolução","10 · 🗓️ Agenda"];
const pkSteps=document.getElementById("steps");
pkTitulos.forEach((t,i)=>{
  const b=document.createElement("button");b.type="button";b.textContent=t;b.dataset.pkGo=String(7+i);
  b.onclick=()=>pkShow(7+i);pkSteps.appendChild(b);
});
function pkShow(i){
  pkAtiva=i;
  document.querySelectorAll(".screen").forEach((s,j)=>s.classList.toggle("hidden",j!==i));
  document.querySelectorAll("#steps button").forEach((b,j)=>b.classList.toggle("on",j===i));
  document.getElementById("back").style.visibility="visible";
  document.getElementById("next").textContent=i===9?"✔ Concluir":"Próximo →";
  try{history.replaceState(null,"","#"+["treinar","evolucao","agenda"][i-7])}catch(e){}
  pkRenderAll();
  window.scrollTo({top:0,behavior:"smooth"});
}
/* botões originais 1–7: sair do modo pacotes e seguir o fluxo de sempre */
document.querySelectorAll("#steps button[data-go]").forEach(b=>b.addEventListener("click",()=>{
  pkAtiva=null;
  try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}
  if(+b.dataset.go===6)document.getElementById("next").textContent="▶️ Treinar agora →";
}));
document.getElementById("back").onclick=()=>{
  if(pkAtiva!==null){if(pkAtiva>7)pkShow(pkAtiva-1);else{pkAtiva=null;go(6)}}
  else go(cur-1);
};
document.getElementById("next").onclick=()=>{
  if(pkAtiva!==null){if(pkAtiva<9)pkShow(pkAtiva+1);else toast("Agenda em dia 💪")}
  else if(cur<6)go(cur+1);
  else pkShow(7);
};
/* atalhos dentro do fluxo existente (aditivos) */
function pkAtalho(ancoraId,texto,destino,depois){
  const ref=document.getElementById(ancoraId);if(!ref||document.getElementById("pkAtalho-"+ancoraId))return;
  const b=document.createElement("button");b.className="btn red";b.id="pkAtalho-"+ancoraId;b.textContent=texto;
  b.onclick=()=>{try{if(typeof student!=="undefined"&&student.nome){pk.alunoAtual=student.nome;pkSave()}}catch(e){}
    if(depois)depois();pkShow(destino)};
  ref.insertAdjacentElement("afterend",b);
}
pkAtalho("btnGenerate","▶️ Treinar agora com este plano (offline)",7,()=>{
  try{if(typeof planData!=="undefined"&&!planData.length)generate()}catch(e){}});
pkAtalho("btnHome","▶️ Treinar em casa agora (offline)",7,()=>{
  try{if(typeof homeData!=="undefined"&&!homeData.length)generateHome()}catch(e){}
  const f=pk$("pkFonte");if(f)f.value="casa";});
pkAtalho("btnSaveStudent","📈 Evolução, agenda e cobrança deste aluno",8);

/* ponte para a tela de Gestão (gestao.js): mesmos dados, sem duplicar */
window.JailsonPK={get:()=>pk,save:pkSave,render:pkRenderAll,alunos:pkAlunosConhecidos,
  whats:pkWhatsDe,abrirWhats:pkAbrirWhats,status:pkStatusCobranca,money:pkMoney,
  fmt:pkFmtData,today:pkToday,id:pkId,key:pkKey,num:pkNum,sumidos:pkSumidos};

/* ---------- init ---------- */
["pkCkData","pkAvData","pkAgData"].forEach(id=>{if(pk$(id))pk$(id).value=pkToday()});
if(pk$("pkCbVenc"))pk$("pkCbVenc").value=pkToday();
pkRenderAll();
const pkHash={"#treinar":7,"#evolucao":8,"#agenda":9}[location.hash];
if(pkHash!==undefined)pkShow(pkHash);
else if(pk.activeSession)pkShow(7); /* treino em andamento: retoma de onde parou */
})();
