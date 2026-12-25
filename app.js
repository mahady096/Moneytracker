import{initializeApp}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword as si,createUserWithEmailAndPassword as su,GoogleAuthProvider,signInWithPopup,signOut,sendPasswordResetEmail,deleteUser}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import{initializeFirestore,getFirestore,persistentLocalCache,doc,getDoc,setDoc,addDoc,getDocs,updateDoc,deleteDoc,collection,query,orderBy,where,limit,startAfter,onSnapshot,runTransaction,serverTimestamp,Timestamp,writeBatch,increment}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import{firebaseConfig}from"./firebase-config.js";
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=initializeFirestore(app,{localCache:persistentLocalCache()});
// StockPulse is connected as a separate Firebase project. Its source app is never modified.
const STOCKPULSE_FIREBASE_CONFIG={apiKey:"AIzaSyDdPlBysAhWdbJ8KLhwoQaf2Z5EkiYdOUg",authDomain:"my-share-market-495aa.firebaseapp.com",projectId:"my-share-market-495aa",storageBucket:"my-share-market-495aa.firebasestorage.app",messagingSenderId:"1022913056078",appId:"1:1022913056078:web:bcc317b13a880382d2221f"};
const STOCKPULSE_SUPABASE_URL="https://dpdicusxlrdydajkcgev.supabase.co",STOCKPULSE_SUPABASE_ANON_KEY="sb_publishable_vIexTeuEoBjiFoA0F2w2Ag_3GUn_SMX",STOCKPULSE_AUTH_HOOK=STOCKPULSE_SUPABASE_URL+"/functions/v1/auth-hook";
const stockApp=initializeApp(STOCKPULSE_FIREBASE_CONFIG,"MoneyTrackerStockPulseReadOnly"),stockAuth=getAuth(stockApp),stockDb=getFirestore(stockApp);
let stockPulseSnapshot=null,stockPulseLastSync=0,stockPulseSyncBusy=false,stockPulseAccessToken=null,stockPulseRefreshTimer=null;
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/* i18n — English / বাংলা */
let lang="en";
try{lang=localStorage.getItem("mw-lang")==="bn"?"bn":"en"}catch(e){}
const I18N={
 en:{
  home:"Home",acc:"Accounts",rec:"Records",sch:"Schedule",bud:"Plan",zakat:"Zakat",rep:"Reports",
  settings:"Settings",signout:"Sign out",theme:"Theme",langBtn:"বাংলা",
  networth:"Net worth",assets:"Assets",debts:"Debts",income:"Income",spent:"Spent",
  insights:"Smart insights",viewDetails:"View details →",
  signin:"Sign in",create:"Create account",google:"Continue with Google",forgot:"Forgot password?",
  currencyTitle:"Choose your currency",continue:"Continue",
  saveRecord:"Save record",updateRecord:"Update record"
 },
 bn:{
  home:"হোম",acc:"অ্যাকাউন্ট",rec:"লেনদেন",sch:"সিডিউল",bud:"পরিকল্পনা",zakat:"যাকাত",rep:"রিপোর্ট",
  settings:"সেটিংস",signout:"সাইন আউট",theme:"থিম",langBtn:"English",
  networth:"নেট ওয়ার্থ",assets:"সম্পদ",debts:"ঋণ",income:"আয়",spent:"খরচ",
  insights:"স্মার্ট ইনসাইটস",viewDetails:"বিস্তারিত →",
  signin:"সাইন ইন",create:"অ্যাকাউন্ট তৈরি",google:"Google দিয়ে চালিয়ে যান",forgot:"পাসওয়ার্ড ভুলেছেন?",
  currencyTitle:"আপনার মুদ্রা বেছে নিন",continue:"চালিয়ে যান",
  saveRecord:"রেকর্ড সংরক্ষণ",updateRecord:"রেকর্ড আপডেট"
 }
};
function t(k){return(I18N[lang]||I18N.en)[k]||(I18N.en[k]||k)}
function applyLang(){
 document.documentElement.lang=lang==="bn"?"bn":"en";
 const map=[
  ["#nav [data-t=home]",t("home")],["#nav [data-t=acc]",t("acc")],["#nav [data-t=rec]",t("rec")],
  ["#nav [data-t=sch]",t("sch")],["#nav [data-t=bud]",t("bud")],["#nav [data-t=zakat]",t("zakat")],["#nav [data-t=rep]",t("rep")],
  ["#setb",t("settings")],["#out",t("signout")],
  ["#login",t("signin")],["#signup",t("create")],["#google",t("google")],["#forgot",t("forgot")],
  ["#start",t("continue")]
 ];
 map.forEach(([sel,txt])=>{const el=$(sel);if(el)el.textContent=txt});
 const lb=$("#langToggle");if(lb)lb.textContent=t("langBtn");
 // Summary card labels
 document.querySelectorAll(".summary-card small,.hero small").forEach(el=>{
  const k=(el.textContent||"").trim().toLowerCase();
  if(k.includes("net worth")||k.includes("নেট"))el.textContent=t("networth");
  else if(k.includes("asset")||k.includes("সম্পদ"))el.textContent=t("assets");
  else if(k.includes("debt")||k.includes("ঋণ"))el.textContent=t("debts");
  else if(k.includes("income")||k.includes("আয়"))el.textContent=t("income");
  else if(k.includes("spent")||k.includes("খরচ"))el.textContent=t("spent");
 });
 document.querySelectorAll(".summary-card span").forEach(el=>{if(el.textContent.includes("View")||el.textContent.includes("বিস্তারিত"))el.textContent=t("viewDetails")});
 const ih=document.querySelector("#insights")?.previousElementSibling; // may not exist
 try{localStorage.setItem("mw-lang",lang)}catch(e){}
 if(typeof drawSmartInsights==="function"&&typeof D!=="undefined"&&D.records)drawSmartInsights();
 if(typeof updateSyncStatus==="function")updateSyncStatus();
 const ot=$("#offlineText");if(ot&&typeof isOnline==="function"&&!isOnline()&&typeof offlineMsg==="function")ot.textContent=offlineMsg();
}

const fmt=n=>(n/100).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}),cents=v=>{const n=Number.parseFloat(v||0);if(!Number.isFinite(n))return 0;const c=Math.round(n*100);return Number.isSafeInteger(c)?c:0};
const localDate=(d=new Date())=>{const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");return `${y}-${m}-${day}`},monthKey=(d=new Date())=>localDate(d).slice(0,7);
const KINDS=["Bank","Mobile banking","Stock market","Brokerage","Insurance","Government savings","Cooperative","Employer benefits","Cash","Other"],TYPES=["Savings","Current","Salary account","DPS (recurring deposit)","Fixed deposit","Recurring deposit","Mobile wallet (MFS)","Cash","Investment","Brokerage","Shares / Stocks","Mutual fund","Sukuk / Bonds","Gold","Provident fund","Pension","Insurance","Real estate","Vehicle","Loan Receivable","Loan Payable","Loan","Personal loan","Mortgage","Auto loan","Education loan","Business loan","Credit card","Overdraft","Other asset"],DEBT=["Loan Payable","Loan","Personal loan","Mortgage","Auto loan","Education loan","Business loan","Credit card","Overdraft"];
const ACCOUNT_META_FIELDS={
 "Gold":[["weightGrams","Weight (grams)","number","0.001"],["purity","Purity / karat","select","24,22,21,18"],["pricePerGram","Market price per gram","number","0.01"]],
 "Silver":[["weightGrams","Weight (grams)","number","0.001"],["purity","Purity (%)","select","99.9,92.5,80"],["pricePerGram","Market price per gram","number","0.01"]],
 "Savings":[["interestRate","Annual interest / profit rate (%)","number","0.01"]],
 "Current":[["interestRate","Annual interest / profit rate (%)","number","0.01"]],
 "Salary account":[["interestRate","Annual interest / profit rate (%)","number","0.01"]],
 "DPS (recurring deposit)":[["monthlyDeposit","Monthly deposit amount","number","0.01"],["maturityDate","Maturity date","date",""]],
 "Fixed deposit":[["interestRate","Annual interest / profit rate (%)","number","0.01"],["maturityDate","Maturity date","date",""]],
 "Recurring deposit":[["monthlyDeposit","Monthly deposit amount","number","0.01"],["maturityDate","Maturity date","date",""]],
 "Investment":[["units","Units held","number","0.0001"],["purchasePrice","Average purchase price per unit","number","0.01"],["currentPrice","Current market price per unit","number","0.01"]],
 "Brokerage":[["units","Units held","number","0.0001"],["purchasePrice","Average purchase price per unit","number","0.01"],["currentPrice","Current market price per unit","number","0.01"]],
 "Shares / Stocks":[["units","Shares held","number","0.0001"],["purchasePrice","Average purchase price per share","number","0.01"],["currentPrice","Current market price per share","number","0.01"]],
 "Mutual fund":[["units","Units held","number","0.0001"],["purchasePrice","Average purchase price per unit","number","0.01"],["currentPrice","Current NAV per unit","number","0.01"]],
 "Sukuk / Bonds":[["units","Units / face value count","number","0.0001"],["purchasePrice","Purchase price per unit","number","0.01"],["currentPrice","Current value per unit","number","0.01"],["maturityDate","Maturity date","date",""]],
 "Provident fund":[["employeeContribution","Employee contribution balance","number","0.01"],["employerContribution","Employer contribution balance","number","0.01"],["withdrawable","Currently withdrawable?","select","Yes,No"]],
 "Pension":[["withdrawable","Currently withdrawable?","select","Yes,No"]],
 "Insurance":[["policyType","Policy type","text",""],["maturityDate","Maturity date","date",""]],
 "Real estate":[["propertyUse","Property use","select","Personal use,Rental,For resale"],["purchaseValue","Purchase value","number","0.01"],["currentValue","Current estimated value","number","0.01"]],
 "Vehicle":[["purchaseValue","Purchase value","number","0.01"],["currentValue","Current estimated value","number","0.01"]],
 "Loan Receivable":[["borrowerName","Borrower name","text",""],["borrowerContact","Borrower contact (optional)","text",""],["dateLent","Date lent","date",""],["dueDate","Expected repayment date","date",""],["loanPurpose","Purpose / note","text",""]],
 "Loan Payable":[["lenderName","Lender name","text",""],["lenderContact","Lender contact (optional)","text",""],["dateBorrowed","Date borrowed","date",""],["dueDate","Expected repayment date","date",""],["loanPurpose","Purpose / note","text",""]]
};
const CATS=["Food","Groceries","Dining","Transport","Fuel","Vehicle maintenance","Bills","Utilities","Phone & Internet","Rent","Home maintenance","Shopping","Health","Education","Family & Kids","Personal care","Entertainment","Travel","Subscriptions","Insurance","Taxes","Fees & Charges","Gifts & Charity","Business","Debt repayment","Savings","Salary","Interest & Profit","Other"],EXTRA=["categories","debts","goals","zakatAssets","zakatSettings","zakatHistory"],bad=e=>alert(e.message||e);
let dueBusy=0,dueAt=0,cfg=null,slT=null,back=6,recSub=null,recCursor=null,recFirstCursor=null,recOlder=[],recHasMore=false,recLoading=false,recPaged=false,recFrom=null,lim=50,fr=[],ea=null,es=null,ed=null,uid,cur="BDT",D={institutions:[],accounts:[],records:[],scheduled:[],budgets:[],categories:[],debts:[],goals:[],zakatAssets:[],zakatSettings:[],zakatHistory:[]},L={},subs=[],due=0,autoBackupStarted=false;
const show=id=>["auth","onboard","app"].forEach(s=>$("#"+s).hidden=s!==id);
const uref=(...p)=>doc(db,"users",uid,...p),ucol=n=>collection(db,"users",uid,n),add=(n,d)=>{const pending=addDoc(ucol(n),{...d,createdAt:serverTimestamp()});if(!isOnline()){pending.catch(bad);return Promise.resolve({queuedOffline:true})}return pending};
const cred=()=>[auth,$("#email").value.trim(),$("#pass").value],err=e=>$("#err").textContent=e.message;
$("#login").onclick=()=>si(...cred()).catch(err);$("#signup").onclick=()=>su(...cred()).catch(err);
$("#google").onclick=()=>signInWithPopup(auth,new GoogleAuthProvider()).catch(err);$("#out").onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{subs.forEach(f=>f());subs=[];L={};due=0;autoBackupStarted=false;if(!u){show("auth");if(stockAuth.currentUser)signOut(stockAuth).catch(()=>{});return;}uid=u.uid;try{const linked=JSON.parse(localStorage.getItem("mw:sp-link:"+uid)||"null");if(stockAuth.currentUser&&(!linked||linked.uid!==stockAuth.currentUser.uid))await signOut(stockAuth);else if(stockAuth.currentUser&&linked?.uid===stockAuth.currentUser.uid){const cached=JSON.parse(localStorage.getItem("mw:sp-snapshot:"+uid)||"null");if(cached){stockPulseSnapshot=cached;stockPulseSnapshot.stale=true;}}let p=null;try{p=JSON.parse(localStorage.getItem("mw:p:"+uid))}catch(e){}if(!p){p=(await getDoc(uref())).data();if(p?.onboarded)localStorage.setItem("mw:p:"+uid,JSON.stringify({onboarded:true,currency:p.currency||"BDT"}))}if(!p?.onboarded)return show("onboard");cur=p.currency||"BDT";run();lock();}catch(e){show("auth");err(e)}});
$("#start").onclick=async()=>{try{cur=$("#cur").value.trim().toUpperCase()||"BDT";await setDoc(uref(),{currency:cur,onboarded:true});run();tab("acc");}catch(e){bad(e)}};
const syncMeta={};
function updateSyncStatus(){
 const el=$("#syncStatus");if(!el)return;
 const pending=Object.values(syncMeta).some(x=>x.pending);
 const cached=Object.values(syncMeta).some(x=>x.fromCache);
 if(!isOnline())el.textContent=lang==="bn"?"অফলাইন · পরিবর্তন ফোনে সংরক্ষিত":"Offline · changes saved on this device";
 else if(pending)el.textContent=lang==="bn"?"সিঙ্ক হচ্ছে…":"Syncing changes…";
 else if(cached)el.textContent=lang==="bn"?"ক্যাশ করা তথ্য · সিঙ্কের অপেক্ষায়":"Cached data · waiting to sync";
 else el.textContent=lang==="bn"?"সব পরিবর্তন সিঙ্ক হয়েছে":"All changes synced";
}
const sub=(n,q)=>subs.push(onSnapshot(q||ucol(n),{includeMetadataChanges:true},s=>{D[n]=s.docs.map(d=>({id:d.id,...d.data()}));L[n]=1;syncMeta[n]={pending:s.metadata.hasPendingWrites,fromCache:s.metadata.fromCache};updateSyncStatus();draw();},e=>{syncMeta[n]={pending:false,fromCache:true};updateSyncStatus();if(isOnline())bad(e);}));
function run(){show("app");if(stockAuth.currentUser)refreshStockPulsePortfolio(false);$("#date").value=$("#sdate").value=localDate();["institutions","accounts","scheduled","budgets","categories","debts","goals","zakatAssets","zakatSettings","zakatHistory"].forEach(n=>sub(n));subRec();autoBackupStarted=false;setTimeout(()=>maybeAutoCloudBackup(),5000);loadSite();checkAccount();}
function subRec(){recSub&&recSub();recOlder=[];recCursor=null;recFirstCursor=null;recHasMore=false;recPaged=false;const d=new Date();recFrom=new Date(d.getFullYear(),d.getMonth()-back+1,1);recSub=onSnapshot(query(ucol("records"),where("date",">=",Timestamp.fromDate(recFrom)),orderBy("date","desc"),limit(1000)),{includeMetadataChanges:true},s=>{syncMeta.records={pending:s.metadata.hasPendingWrites,fromCache:s.metadata.fromCache};updateSyncStatus();const first=s.docs.map(x=>({id:x.id,...x.data()})),firstCursor=s.docs.at(-1)||null;if(!recPaged||recFirstCursor?.id!==firstCursor?.id){recOlder=[];recPaged=false;recFirstCursor=firstCursor;recCursor=firstCursor;recHasMore=s.size===1000;}const ids=new Set(first.map(x=>x.id));D.records=[...first,...recOlder.filter(x=>!ids.has(x.id))];L.records=1;draw()});subs.push(recSub)}
async function loadOlderRecords(){if(recLoading)return;recLoading=true;$("#more").disabled=true;$("#more").textContent="Loading older records…";try{if(recHasMore&&recCursor){recPaged=true;const s=await getDocs(query(ucol("records"),where("date",">=",Timestamp.fromDate(recFrom)),orderBy("date","desc"),startAfter(recCursor),limit(1000)));const page=s.docs.map(x=>({id:x.id,...x.data()})),ids=new Set(D.records.map(x=>x.id));recOlder.push(...page.filter(x=>!ids.has(x.id)));if(s.docs.length)recCursor=s.docs.at(-1);recHasMore=s.size===1000;D.records=[...D.records,...page.filter(x=>!ids.has(x.id))];}else if(back<240){back+=3;subRec();}}catch(e){bad(e)}finally{recLoading=false;$("#more").disabled=false;draw()}}
const themeModes=["auto","light","dark"];
function applyTheme(mode){
  const root=document.documentElement;
  if(mode==="auto")root.removeAttribute("data-theme");else root.setAttribute("data-theme",mode);
  const b=$("#themeToggle");if(b){b.textContent="Theme: "+mode[0].toUpperCase()+mode.slice(1);b.setAttribute("aria-label","Appearance: "+mode);}
  try{localStorage.setItem("mw-theme",mode)}catch(e){}
}
let themeMode="auto";
try{themeMode=themeModes.includes(localStorage.getItem("mw-theme"))?localStorage.getItem("mw-theme"):"auto"}catch(e){}
applyTheme(themeMode);
$("#themeToggle").onclick=()=>{themeMode=themeModes[(themeModes.indexOf(themeMode)+1)%themeModes.length];applyTheme(themeMode)};
$("#langToggle")&&($("#langToggle").onclick=()=>{lang=lang==="bn"?"en":"bn";applyLang();});
applyLang();

/* ——— Strong offline mode ———
 * Firestore persistentLocalCache already queues writes offline.
 * This layer adds clear UX, guards pure-network actions, and improves SW recovery.
 */
const NET_ONLY_IDS=["cloudBackup","cloudRestore","spConnect","spRefresh","adminBtn","google","msgSend"];
function isOnline(){return navigator.onLine!==false}
function offlineMsg(){
  return lang==="bn"
    ?"আপনি অফলাইন। ডেটা দেখা ও নতুন রেকর্ড যোগ করা যাবে — অনলাইন হলে নিজে থেকে সিঙ্ক হবে।"
    :"You are offline. You can still view data and add records — they will sync when you are back online.";
}
function onlineMsg(){
  return lang==="bn"?"আবার অনলাইন। পরিবর্তনগুলো সিঙ্ক হচ্ছে…":"Back online. Syncing your changes…";
}
function setOfflineUI(off){
  document.body.classList.toggle("offline",!!off);
  const ban=$("#offlineBanner"),txt=$("#offlineText");
  if(ban){ban.hidden=!off;if(txt)txt.textContent=offlineMsg()}
  NET_ONLY_IDS.forEach(id=>{const el=$("#"+id);if(el){el.classList.add("net-only");el.disabled=!!off||el.dataset.forceDisabled==="1"}});
  updateSyncStatus();
  // StockPulse connect form fields
  ["spEmail","spPassword"].forEach(id=>{const el=$("#"+id);if(el)el.disabled=!!off});
}
function onConnectivityChange(){
  const off=!isOnline();
  setOfflineUI(off);
  if(!off){
    toast(onlineMsg());
    // Retry auto backup and StockPulse refresh when connectivity returns
    if(uid){
      runDue().catch(bad);updateSyncStatus();
      autoBackupStarted=false;
      setTimeout(()=>maybeAutoCloudBackup(),2000);
      if(stockAuth.currentUser)setTimeout(()=>refreshStockPulsePortfolio(false),1500);
    }
  }
}
window.addEventListener("online",onConnectivityChange);
window.addEventListener("offline",onConnectivityChange);
setOfflineUI(!isOnline());

// Guard cloud backup / restore when offline
const _cloudBackupClick=$("#cloudBackup")&&$("#cloudBackup").onclick;
const _cloudRestoreClick=$("#cloudRestore")&&$("#cloudRestore").onclick;

document.addEventListener("click",e=>{
 const b=e.target.closest("[data-quick]");if(!b)return;
 const kind=b.dataset.quick;tab("rec");$("#type").value=kind;$("#type").dispatchEvent(new Event("change"));
 $("#date").value=localDate();$("#amt").focus();window.scrollTo({top:0,behavior:"smooth"});
});
const tab=t=>{if(t==="rep"&&back<12&&uid){back=12;subRec()}document.querySelectorAll(".tab").forEach(e=>e.hidden=e.id!=="t-"+t);document.querySelectorAll("#nav button").forEach(b=>b.classList.toggle("on",b.dataset.t===t));};
$("#nav").onclick=e=>e.target.dataset.t&&tab(e.target.dataset.t);tab("home");
const o=(l,f=x=>x)=>l.map(x=>`<option>${esc(f(x))}</option>`).join(""),bar=(p,x)=>`<div class="bar"><i class="${x?"over":""}" style="width:${Math.min(100,p||0)}%"></i></div>`;
for(const id of["ikind"])$("#"+id).innerHTML=o(KINDS);$("#atype").innerHTML=o(TYPES);for(const id of["cat","scat","bcat"])$("#"+id).innerHTML=o(CATS);
$("#bcat").innerHTML=o(["Total",...CATS]);
const cats=()=>[...CATS,...D.categories.map(c=>c.name).filter(n=>!CATS.includes(n))];
const nameOf=id=>{const a=D.accounts.find(x=>x.id===id);if(!a)return"?";const i=D.institutions.find(x=>x.id===a.instId);return(i?i.name+" / ":"")+a.name};
const day=r=>localDate(r.date.toDate());
function draw(){
if(!due&&L.accounts&&L.scheduled){due=1;dueAt=Date.now();runDue();}
const sortedAccounts=[...D.accounts].sort((a,b)=>nameOf(a.id).localeCompare(nameOf(b.id),undefined,{sensitivity:"base"}));
const ao=sortedAccounts.map(a=>`<option value="${a.id}">${esc(nameOf(a.id))}</option>`).join("");
for(const id of["from","to","sfrom","sto"]){
 const e=$("#"+id),v=e.value,searchId={from:"fromSearch",to:"toSearch",sfrom:"sfromSearch",sto:"stoSearch"}[id];
 const q=($("#"+searchId)?.value||"").trim().toLowerCase();
 const list=q?sortedAccounts.filter(a=>nameOf(a.id).toLowerCase().includes(q)):sortedAccounts;
 const options=list.map(a=>`<option value="${a.id}">${esc(nameOf(a.id))}</option>`).join("");
 e.innerHTML=(id==="sto"?'<option value="">To: none (expense)</option>':id==="sfrom"?'<option value="">From: none (income)</option>':"")+options;
 if(v&&list.some(a=>a.id===v))e.value=v;else if(v)e.value="";
}
const stmtAcc=$("#stmtAccount"),stmtAccValue=stmtAcc.value,stmtQ=($("#stmtAccountSearch")?.value||"").trim().toLowerCase(),stmtList=sortedAccounts.filter(a=>!stmtQ||nameOf(a.id).toLowerCase().includes(stmtQ));
stmtAcc.innerHTML='<option value="">All accounts</option>'+stmtList.map(a=>`<option value="${a.id}">${esc(nameOf(a.id))}</option>`).join("");
if(stmtAccValue&&stmtList.some(a=>a.id===stmtAccValue))stmtAcc.value=stmtAccValue;
const stmtCat=$("#stmtCategory"),stmtCatValue=stmtCat.value;
stmtCat.innerHTML='<option value="">All categories</option>'+cats().map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");
if(stmtCatValue)stmtCat.value=stmtCatValue;
const fv=$("#rfil").value,cv=$("#rcatfil").value,rq=($("#rfilSearch")?.value||"").trim().toLowerCase(),rlist=sortedAccounts.filter(a=>!rq||nameOf(a.id).toLowerCase().includes(rq));$("#rfil").innerHTML='<option value="">All accounts</option>'+rlist.map(a=>`<option value="${a.id}">${esc(nameOf(a.id))}</option>`).join("");$("#rfil").value=fv;
const catOptions=cats();$("#rcatfil").innerHTML='<option value="">All categories</option>'+catOptions.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");$("#rcatfil").value=cv;
for(const[id,pre]of[["cat",[]],["scat",[]],["bcat",["Total"]]]){const e=$("#"+id),v=e.value;e.innerHTML=o([...pre,...cats()]);if(v)e.value=v}
$("#cmgr").innerHTML=D.categories.map(c=>`<li data-c="${c.id}"><span>${esc(c.name)}</span><button class="alt" data-c="${c.id}" aria-label="Delete category">×</button></li>`).join("")||"<li>No custom categories yet.</li>";
const iv=$("#ainst").value;$("#ainst").innerHTML=D.institutions.map(i=>`<option value="${i.id}">${esc(i.name)}</option>`).join("");if(iv)$("#ainst").value=iv;
const m=monthKey(),sp={};let inc=0,exp=0,ast=0,dbt=0;
D.accounts.forEach(a=>a.balance>0?ast+=a.balance:dbt+=a.balance);
if(cur==="BDT"&&stockPulseSnapshot?.currentValue>0&&stockPulseSnapshot.missingPrices===0)ast+=Math.round(stockPulseSnapshot.currentValue*100);
D.records.forEach(r=>{if(day(r).slice(0,7)!==m)return;if(r.type==="income")inc+=r.amount;if(r.type==="expense"){exp+=r.amount;sp[r.category]=(sp[r.category]||0)+r.amount;}});
$("#net").textContent=fmt(ast+dbt)+" "+cur;$("#ast").textContent=fmt(ast);$("#dbt").textContent=fmt(-dbt);$("#inc").textContent=fmt(inc);$("#exp").textContent=fmt(exp);$("#cashflow").innerHTML=bars();
$("#cats").innerHTML=Object.entries(sp).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<li><span>${esc(c)}${bar(v/exp*100)}</span><b>${fmt(v)}</b></li>`).join("")||"<li>No spending this month yet.</li>";
const loose=D.accounts.some(a=>!D.institutions.some(i=>i.id===a.instId));
$("#insts").innerHTML=[...D.institutions,...(loose?[{id:"",name:"Unassigned",kind:"Older accounts"}]:[])].map(i=>{const l=D.accounts.filter(a=>i.id?a.instId===i.id:!D.institutions.some(x=>x.id===a.instId));return`<h4 ${i.id?`data-i="${i.id}"`:""}>${esc(i.name)}<small>${esc(i.kind)}, ${fmt(l.reduce((s,a)=>s+a.balance,0))}</small></h4><div class="tiles">${l.map(a=>`<div class="tile" data-a="${a.id}"><small>${esc(a.name)}</small><b class="${a.balance<0?"expense":""}">${a.balance<0?"-":""}${cur} ${fmt(Math.abs(a.balance))}</b></div>`).join("")}${i.id?`<div class="tile new" data-n="${i.id}">+ Add account</div>`:""}</div>`}).join("")||"<p class='hint'>Add an institution first, such as a bank, mobile banking or insurance provider.</p>";
$("#recs").innerHTML=(fr=D.records.filter(r=>(!$("#rfil").value||r.accountId===$("#rfil").value||r.toAccountId===$("#rfil").value)&&(!$("#rsearch").value||(r.note+" "+r.category+" "+nameOf(r.accountId)+" "+(r.toAccountId?nameOf(r.toAccountId):"")).toLowerCase().includes($("#rsearch").value.toLowerCase()))&&(!$("#rtype").value||r.type===$("#rtype").value)&&(!$("#rcatfil").value||r.category===$("#rcatfil").value)&&(!$("#rfromdate").value||day(r)>=$("#rfromdate").value)&&(!$("#rtodate").value||day(r)<=$("#rtodate").value))).slice(0,lim).map(r=>`<li data-r="${r.id}"><span>${r.type==="transfer"?esc(nameOf(r.accountId))+" to "+esc(nameOf(r.toAccountId)):esc(r.category)+", "+esc(nameOf(r.accountId))}<small>${day(r)} ${esc(r.note||"")}</small></span><b class="${r.type}">${r.type==="expense"?"-":r.type==="income"?"+":""}${fmt(r.amount)}</b><button class="alt" data-id="${r.id}" aria-label="Delete record">×</button></li>`).join("")||"<li>No records yet.</li>";$("#more").textContent=fr.length>lim?"Show more":recLoading?"Loading older records…":recHasMore?"Load next 1,000 records":"Load older records ("+back+" months loaded)";$("#more").hidden=fr.length<=lim&&!recHasMore&&back>=240;
$("#schs").innerHTML=D.scheduled.map(s=>`<li data-e="${s.id}"><span>${esc(s.name)}<small>${s.fromId?esc(nameOf(s.fromId)):"Income"}${s.toId?" to "+esc(nameOf(s.toId)):", "+esc(s.cat)}, ${s.freq}, ${sline(s)}</small></span><b>${fmt(s.amount)}</b><button class="alt" data-s="${s.id}" aria-label="Delete schedule">×</button></li>`).join("")||"<li>No schedules yet.</li>";
$("#buds").innerHTML=D.budgets.map(b=>{const v=b.cat==="Total"?exp:sp[b.cat]||0,remain=Math.max(0,b.limit-v),pct=Math.round(v/b.limit*100);return`<li class="progress-item"><span><strong>${esc(b.cat)}</strong><small>${fmt(v)} spent of ${fmt(b.limit)} · ${pct}% used</small>${bar(v/b.limit*100,v>b.limit)}<small class="${v>b.limit?"expense":""}">${v>b.limit?fmt(v-b.limit)+" over budget":fmt(remain)+" remaining"}</small></span><button class="alt" data-b="${b.id}" aria-label="Delete budget">×</button></li>`}).join("")||"<li>No budgets yet.</li>";
const today=localDate(),reminderEnd=new Date();reminderEnd.setDate(reminderEnd.getDate()+7);const reminderCutoff=localDate(reminderEnd);
const dueSchedules=D.scheduled.filter(s=>left(s)!==0&&s.next<=reminderCutoff).sort((a,b)=>a.next.localeCompare(b.next));
$("#reminders").innerHTML=dueSchedules.map(s=>{const days=Math.round((new Date(s.next+"T00:00:00")-new Date(today+"T00:00:00"))/864e5),label=days<0?"Overdue by "+Math.abs(days)+" days":days===0?"Due today":"Due in "+days+" days";return`<li><span><strong>${esc(s.name)}</strong><small>${label} · ${fmt(s.amount)}</small></span><button class="alt" data-e="${s.id}">View</button></li>`}).join("")||"<li>No payments due in the next 7 days.</li>";
$("#upc").innerHTML=D.scheduled.filter(s=>left(s)!==0).sort((a,b)=>a.next<b.next?-1:1).slice(0,5).map(s=>`<li><span>${esc(s.name)}<small>${s.next}</small></span><b>${fmt(s.amount)}</b></li>`).join("")||"<li>No upcoming schedules.</li>";$("#alerts").innerHTML=D.budgets.map(b=>{const v=b.cat==="Total"?exp:sp[b.cat]||0,p=v/b.limit*100;return p>=80?`<li><span>${esc(b.cat)} budget<small>${p>=100?"Over budget":"Reached "+Math.round(p)+"%"}: ${fmt(v)} of ${fmt(b.limit)}</small></span></li>`:""}).join("")||"<li>No alerts.</li>";
$("#goals").innerHTML=D.goals.map(g=>{const pct=Math.round(g.saved/g.target*100),remaining=Math.max(0,g.target-g.saved);return`<li class="progress-item" data-g="${g.id}" role="button" tabindex="0"><span><strong>${esc(g.name)}</strong><small>${fmt(g.saved)} saved of ${fmt(g.target)} · ${pct}%</small>${bar(g.saved/g.target*100)}<small>${remaining?fmt(remaining)+" to go":"Goal completed"}</small><small>Tap here to add savings</small></span><button class="alt" data-gd="${g.id}" aria-label="Delete goal">×</button></li>`}).join("")||"<li>No goals yet.</li>";
let rc=D.accounts.filter(a=>a.type==="Loan Receivable").reduce((v,a)=>v+Math.max(0,Number(a.balance)||0),0),ow=D.accounts.filter(a=>a.type==="Loan Payable").reduce((v,a)=>v+Math.max(0,-(Number(a.balance)||0)),0);D.debts.forEach(d=>{const rm=Math.max(0,(Number(d.amount)||0)-(Number(d.paid)||0));d.dir==="lent"?rc+=rm:ow+=rm});
const linkedLoans=D.accounts.filter(a=>a.type==="Loan Receivable"||a.type==="Loan Payable").map(a=>{const receivable=a.type==="Loan Receivable",meta=a.accountMeta||{},outstanding=Math.abs(Number(a.balance)||0);return `<li data-a="${a.id}"><span>${esc(a.name)}<small>${receivable?"Loan Receivable · They owe you":"Loan Payable · You owe them"} · ${esc(receivable?(meta.borrowerName||"Borrower not specified"):(meta.lenderName||"Lender not specified"))}${meta.dueDate?" · Due "+esc(meta.dueDate):""} · Account balance updates through transfers</small></span><b class="${receivable?"income":"expense"}">${fmt(outstanding)}</b><button class="alt" data-a="${a.id}" aria-label="Open loan account">Open</button></li>`}).join("");
const legacyLoans=D.debts.map(d=>`<li data-p="${d.id}"><span>${esc(d.person)}${bar(d.amount?d.paid/d.amount*100:0)}<small>${d.dir==="lent"?"Lent":"Borrowed"}, ${fmt(d.paid)} of ${fmt(d.amount)} settled${d.dir==="borrowed"?" · "+(d.repaymentTerm==="long"?"Long-term, 12-month installments":"Short-term / due within 12 months"):""}${d.note?", "+esc(d.note):""}. Tap to record a payment</small></span><button class="alt" data-de="${d.id}" aria-label="Edit debt">Edit</button><button class="alt" data-dd="${d.id}" aria-label="Delete">×</button></li>`).join("");
$("#debts").innerHTML=`<li><span>You will receive<small>Loan Receivable accounts + legacy lent entries</small></span><b class="income">${fmt(rc)}</b></li><li><span>You owe<small>Loan Payable accounts + legacy borrowed entries</small></span><b class="expense">${fmt(ow)}</b></li>`+(linkedLoans||"")+legacyLoans;
drawSmartInsights();drawRep();drawZakat();drawStockPulsePanel();}
function drawSmartInsights(){
 const now=new Date(),m=monthKey(),prev=new Date(now.getFullYear(),now.getMonth()-1,1),pm=monthKey(prev);
 let income=0,expense=0,prevExpense=0,prevIncome=0;const categories={};
 D.records.forEach(r=>{const k=day(r).slice(0,7);if(k===m&&r.type==="income")income+=r.amount;if(k===m&&r.type==="expense"){expense+=r.amount;categories[r.category||"Other"]=(categories[r.category||"Other"]||0)+r.amount;}if(k===pm&&r.type==="expense")prevExpense+=r.amount;if(k===pm&&r.type==="income")prevIncome+=r.amount;});
 const top=Object.entries(categories).sort((a,b)=>b[1]-a[1])[0],over=D.budgets.filter(b=>{const used=b.cat==="Total"?expense:categories[b.cat]||0;return used>=b.limit;});
 const dueSoon=(D.scheduled||[]).filter(s=>{if(!s.next||(s.total>0&&(s.done||0)>=s.total))return false;const days=Math.ceil((new Date(s.next+"T00:00:00")-new Date(localDate()+"T00:00:00"))/864e5);return days>=0&&days<=7;}).length;
 const tips=[];
 const bn=lang==="bn";
 if(!D.records.length)tips.push(bn?"প্রথম আয় বা খরচ যোগ করুন — তাহলেই স্মার্ট ইনসাইটস দেখা যাবে।":"Add your first income or expense to unlock useful financial insights.");
 else if(income===0&&expense>0)tips.push(bn?"এই মাসে কোনো আয় রেকর্ড করা হয়নি। মিসিং আয় যোগ করলে ক্যাশ-ফ্লো স্পষ্ট হবে।":"No income has been recorded this month. Add any missing income to get a clearer cash-flow picture.");
 else if(income>0&&expense>income)tips.push(bn?`এই মাসে খরচ আয়ের চেয়ে বেশি (${fmt(expense-income)} ${cur})। অপ্রয়োজনীয় খরচ কমান।`:`Your recorded expenses are higher than income this month by ${fmt(expense-income)}. Review non-essential spending.`);
 else if(income>0){const sav=Math.max(0,income-expense),rate=Math.round(sav/income*100);tips.push(bn?`এই মাসের সঞ্চয়: ${fmt(sav)} (${rate}% আয়)।`:`Your recorded savings this month are ${fmt(sav)} (${rate}% of income).`);}
 if(top)tips.push(bn?`এই মাসের সবচেয়ে বেশি খরচ: ${top[0]} (${fmt(top[1])})।`:`${top[0]} is your highest recorded spending category this month (${fmt(top[1])}).`);
 if(over.length)tips.push(bn?`${over.length}টি বাজেট সীমা অতিক্রম করেছে বা সমান। Plan ট্যাব দেখুন।`:`${over.length} budget${over.length>1?"s are":" is"} at or above the limit. Review the Plan tab.`);
 else if(prevExpense>0&&expense>0){const diff=Math.round(Math.abs(expense-prevExpense)/prevExpense*100);tips.push(expense<prevExpense?(bn?`এখন পর্যন্ত খরচ গত মাসের চেয়ে ${diff}% কম।`:`Spending is ${diff}% lower than last month so far.`):(bn?`এখন পর্যন্ত খরচ গত মাসের চেয়ে ${diff}% বেশি।`:`Spending is ${diff}% higher than last month so far.`));}
 if(dueSoon>0)tips.push(bn?`আগামী ৭ দিনে ${dueSoon}টি নির্ধারিত পেমেন্ট আছে। Schedule ট্যাব চেক করুন।`:`You have ${dueSoon} scheduled payment${dueSoon>1?"s":""} due in the next 7 days. Check the Schedule tab.`);
 if(prevIncome>0&&income>0&&income<prevIncome*0.7)tips.push(bn?"এই মাসের আয় গত মাসের তুলনায় উল্লেখযোগ্যভাবে কম। মিসিং আয় আছে কিনা দেখুন।":"Income this month is significantly lower than last month. Check for missing income entries.");
 $("#insights").innerHTML=tips.map(t=>`<li>${esc(t)}</li>`).join("")||(bn?"<li>আরও লেনদেন যোগ হলে ইনসাইটস আপডেট হবে।</li>":"<li>Insights will appear as your financial activity grows.</li>");
}
const eff=r=>r.type==="income"?r.amount:-r.amount;
async function apply(r,sign,fn){
 const ids=[r.accountId,...(r.type==="transfer"?[r.toAccountId]:[])],local=ids.map(id=>D.accounts.find(a=>a.id===id));
 if(local.some(a=>!a))throw new Error("The selected account is not available in the local data. Connect to the internet and refresh first.");
 if(!isOnline()){
  const deltas=[sign*eff(r),...(r.type==="transfer"?[-sign*eff(r)]:[])];
  local.forEach((a,i)=>{if(!Number.isSafeInteger((Number(a.balance)||0)+deltas[i]))throw new Error("This transaction would exceed the supported balance range.")});
  const batch=writeBatch(db);ids.forEach((id,i)=>batch.update(uref("accounts",id),{balance:increment(deltas[i])}));fn(batch);batch.commit().catch(bad);return;
 }
 await runTransaction(db,async t=>{
  const snaps=await Promise.all(ids.map(i=>t.get(uref("accounts",i))));
  if(snaps.some(x=>!x.exists()))throw new Error("The selected account no longer exists. Refresh and try again.");
  const deltas=[sign*eff(r),...(r.type==="transfer"?[-sign*eff(r)]:[])];
  snaps.forEach((snap,i)=>{const next=snap.data().balance+deltas[i];if(!Number.isSafeInteger(next))throw new Error("This transaction would exceed the supported balance range.");t.update(snap.ref,{balance:next})});
  fn(t);
 });
}
const adv=(d,f)=>{const [yy,mm,dd]=d.split("-").map(Number);if(f==="weekly"){const x=new Date(Date.UTC(yy,mm-1,dd+7));return x.toISOString().slice(0,10);}const addMonths=f==="quarterly"?3:f==="yearly"?12:1;const first=new Date(Date.UTC(yy,mm-1+addMonths,1));const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();return new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),Math.min(dd,last))).toISOString().slice(0,10)};
async function runDue(){
if(!isOnline())return;
const today=localDate();
for(const s of D.scheduled){
 let n=s.next,k=0;
 while(n<=today&&k++<12){
  const recordId="schedule_"+s.id+"_"+n, recordRef=doc(ucol("records"),recordId), scheduleRef=uref("scheduled",s.id);
  try{
   const advanced=await runTransaction(db,async t=>{
    const sr=await t.get(scheduleRef);
    if(!sr.exists())return false;
    const live=sr.data();
    if(live.next!==n || (live.total>0&&(live.done||0)>=live.total))return false;
    const rr=await t.get(recordRef);
    if(rr.exists())return false;
    const type=!live.fromId?"income":live.toId?"transfer":"expense";
    const accountIds=[live.fromId||live.toId,...(type==="transfer"?[live.toId]:[])],snaps=[];
    for(const id of accountIds)snaps.push(await t.get(uref("accounts",id)));
    if(snaps.some(x=>!x.exists()))throw new Error("A scheduled payment account no longer exists.");
    const amount=live.amount,sign=type==="income"?1:-1;
    const rec={type,amount,accountId:live.fromId||live.toId,category:type==="transfer"?"":live.cat,note:"Scheduled: "+live.name+(live.total>0?" ("+((live.done||0)+1)+"/"+live.total+")":""),date:Timestamp.fromDate(new Date(n+"T00:00:00Z")),createdAt:serverTimestamp()};
    if(type==="transfer")rec.toAccountId=live.toId;
    t.update(snaps[0].ref,{balance:snaps[0].data().balance+sign*amount});
    if(snaps[1])t.update(snaps[1].ref,{balance:snaps[1].data().balance-sign*amount});
    const next=adv(n,live.freq),done=(live.done||0)+1;
    t.set(recordRef,rec);t.update(scheduleRef,{next,done});return next;
   });
   if(!advanced)break;n=advanced;
  }catch(e){bad(e);break;}
 }
}
}
const left=s=>s.total>0?Math.max(0,s.total-(s.done||0)):null;
function endOf(s){const r=left(s);if(!r)return"";let e=s.next;for(let i=1;i<r;i++)e=adv(e,s.freq);return e}
function sline(s){const r=left(s);if(r===0)return"completed, "+s.total+"/"+s.total+" paid";const e=endOf(s),t=localDate();return (s.done||0)+(s.total>0?"/"+s.total:"")+" paid, next "+s.next+(e?", "+r+" left, ends "+e+" ("+Math.ceil((new Date(e)-new Date(t))/864e5)+" days)":"")}

const PAL=["#0f766e","#3cc4b8","#f59e0b","#ef4444","#6366f1","#ec4899","#84cc16","#0ea5e9","#a855f7","#94a3b8"];
const donut=en=>{const t=en.reduce((s,e)=>s+e[1],0);if(!t)return"<p class='hint'>No data yet.</p>";let o=25;const seg=en.map((e,i)=>{const p=e[1]/t*100,c=`<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${PAL[i%10]}" stroke-width="6" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${o}"/>`;o-=p;return c}).join("");return`<div class="dn"><svg viewBox="0 0 42 42" role="img" aria-label="Chart">${seg}</svg><ul>${en.map((e,i)=>`<li><span><i class="sw" style="background:${PAL[i%10]}"></i>${esc(e[0])}</span><b>${fmt(e[1])} <small>${Math.round(e[1]/t*100)}%</small></b></li>`).join("")}</ul></div>`};
const lastMonths=n=>{const d=new Date(),a=[];for(let i=n-1;i>=0;i--)a.push(monthKey(new Date(d.getFullYear(),d.getMonth()-i,1)));return a};
const bars=()=>{
 const ms=lastMonths(6),S=Object.fromEntries(ms.map(k=>[k,[0,0]]));
 D.records.forEach(r=>{const k=day(r).slice(0,7);if(S[k]&&r.type!=="transfer")S[k][r.type==="income"?0:1]+=r.amount});
 const mx=Math.max(1,...ms.flatMap(k=>S[k]));
 return `<svg class="ch" viewBox="0 0 300 140" role="group" aria-label="Income vs expense, tap a bar to view its value">${ms.map((k,i)=>{
  const x=10+i*48,a=S[k][0]/mx*100,b=S[k][1]/mx*100;
  const income=fmt(S[k][0])+" "+cur,expense=fmt(S[k][1])+" "+cur;
  return `<rect data-flow="income" data-month="${k}" x="${x}" y="${110-a}" width="18" height="${Math.max(a,1)}" rx="2" fill="#0f766e" tabindex="0" role="button" aria-label="${k} income ${income}"><title>${k} Income: ${income}</title></rect><rect data-flow="expense" data-month="${k}" x="${x+20}" y="${110-b}" width="18" height="${Math.max(b,1)}" rx="2" fill="#ef4444" tabindex="0" role="button" aria-label="${k} expense ${expense}"><title>${k} Expense: ${expense}</title></rect><text x="${x+19}" y="128" text-anchor="middle" font-size="9">${k.slice(2)}</text>`;
 }).join("")}</svg><p class="hint"><i class="sw" style="background:#0f766e;margin-left:0"></i>Income<i class="sw" style="background:#ef4444"></i>Expense</p>`;
};
const trend=()=>{const ms=lastMonths(12),nw=D.accounts.reduce((s,a)=>s+a.balance,0),v=ms.map(k=>nw-D.records.reduce((s,r)=>r.type!=="transfer"&&day(r).slice(0,7)>k?s+eff(r):s,0)),mn=Math.min(...v),mx=Math.max(...v),y=x=>105-(x-mn)/((mx-mn)||1)*85;
return`<svg class="ch" viewBox="0 0 300 135" role="img" aria-label="Net worth trend"><polyline fill="none" stroke="#0f766e" stroke-width="2" points="${v.map((x,i)=>(10+i*25.4).toFixed(1)+","+y(x).toFixed(1)).join(" ")}"/><text x="10" y="12" font-size="9">${fmt(mx)}</text><text x="10" y="118" font-size="9">${fmt(mn)}</text><text x="10" y="131" font-size="9">${ms[0]}</text><text x="290" y="131" font-size="9" text-anchor="end">${ms[11]}</text></svg>`};
const charts=X=>`<h3>Expense by category</h3>${donut(Object.entries(X).sort((a,b)=>b[1]-a[1]))}<h3>Income vs expense, last 6 months</h3>${bars()}<h3>Net worth trend, 12 months</h3>${trend()}<h3>Assets by account type</h3>${donut(Object.entries(D.accounts.filter(a=>a.balance>0).reduce((o,a)=>(o[a.type||"Other"]=(o[a.type||"Other"]||0)+a.balance,o),{})).sort((a,b)=>b[1]-a[1]))}`;
async function applyEdit(old,nw,id){
 const dx={},ad=(r,sign)=>{dx[r.accountId]=(dx[r.accountId]||0)+sign*eff(r);if(r.type==="transfer")dx[r.toAccountId]=(dx[r.toAccountId]||0)-sign*eff(r)};ad(old,-1);ad(nw,1);
 const ids=Object.keys(dx),local=ids.map(i=>D.accounts.find(a=>a.id===i));
 if(local.some(a=>!a))throw new Error("An account used by this record is not available locally. Connect and refresh first.");
 if(!isOnline()){
  local.forEach((a,k)=>{if(!Number.isSafeInteger((Number(a.balance)||0)+dx[ids[k]]))throw new Error("Balance out of range.")});
  const batch=writeBatch(db);ids.forEach((accountId,k)=>batch.update(uref("accounts",accountId),{balance:increment(dx[accountId])}));
  batch.set(uref("records",id),{...nw,...(old.createdAt?{createdAt:old.createdAt}:{})});batch.commit().catch(bad);return;
 }
 await runTransaction(db,async t=>{const sn=await Promise.all(ids.map(i=>t.get(uref("accounts",i))));
  sn.forEach((snap,k)=>{if(!snap.exists())throw new Error("An account used by this record no longer exists.");const b=snap.data().balance+dx[ids[k]];if(!Number.isSafeInteger(b))throw new Error("Balance out of range.");t.update(snap.ref,{balance:b})});
  t.set(uref("records",id),{...nw,...(old.createdAt?{createdAt:old.createdAt}:{})});
 });
}
let er=null;
function editRec(r){er=r.id;$("#fromSearch").value=$("#toSearch").value="";$("#type").value=r.type;$("#type").onchange();$("#amt").value=r.amount/100;$("#from").value=r.accountId;if(r.toAccountId)$("#to").value=r.toAccountId;if(r.category)$("#cat").value=r.category;$("#date").value=day(r);$("#note").value=r.note||"";$("#save").textContent="Update record";$("#rcancel").hidden=false;scrollTo(0,0)}
const endRec=()=>{er=null;$("#amt").value=$("#note").value="";$("#date").value=localDate();$("#save").textContent="Save record";$("#rcancel").hidden=true};
function filterAccountPicker(id){
 const searchId={from:"fromSearch",to:"toSearch",sfrom:"sfromSearch",sto:"stoSearch",rfil:"rfilSearch",stmtAccount:"stmtAccountSearch"}[id];
 const e=$("#"+id),q=($("#"+searchId)?.value||"").trim().toLowerCase(),v=e.value;
 const list=[...D.accounts].sort((a,b)=>nameOf(a.id).localeCompare(nameOf(b.id),undefined,{sensitivity:"base"}))
  .filter(a=>!q||nameOf(a.id).toLowerCase().includes(q));
 const prefix=id==="rfil"?'<option value="">All accounts</option>':id==="sfrom"?'<option value="">From: none (income)</option>':id==="sto"?'<option value="">To: none (expense)</option>':id==="stmtAccount"?'<option value="">All accounts</option>':"";
 e.innerHTML=prefix+list.map(a=>`<option value="${a.id}">${esc(nameOf(a.id))}</option>`).join("");
 if(v&&list.some(a=>a.id===v))e.value=v;else if(v)e.value="";
}
for(const id of["from","to","sfrom","sto","rfil","stmtAccount"])$("#"+({from:"fromSearch",to:"toSearch",sfrom:"sfromSearch",sto:"stoSearch",rfil:"rfilSearch",stmtAccount:"stmtAccountSearch"}[id])).addEventListener("input",()=>{filterAccountPicker(id);if(id==="rfil")refreshRecordFilters();if(id==="stmtAccount")$("#stmtStatus").textContent="Account list filtered."});

$("#rcancel").onclick=endRec;const refreshRecordFilters=()=>{lim=50;draw()};
["rsearch","rfil","rtype","rcatfil","rfromdate","rtodate"].forEach(id=>$("#"+id).addEventListener(id==="rsearch"?"input":"change",refreshRecordFilters));
$("#rreset").onclick=()=>{["rsearch","rfil","rtype","rcatfil","rfromdate","rtodate"].forEach(id=>$("#"+id).value="");refreshRecordFilters()};
function editInst(id){const i=D.institutions.find(x=>x.id===id),n=prompt("Rename this institution. Leave empty to delete it (only possible when it has no accounts).",i.name);if(n===null)return;if(n.trim())return updateDoc(uref("institutions",id),{name:n.trim()}).catch(bad);if(D.accounts.some(a=>a.instId===id))return alert("Move or delete its accounts first.");deleteDoc(uref("institutions",id)).catch(bad)}
function reportRange(){
 const mode=$("#rperiod").value||"month";
 if(mode==="year"){
  const y=Math.max(2000,Math.min(2100,Number($("#ryear").value)||new Date().getFullYear()));
  $("#ryear").value=y;
  return {mode,key:String(y),label:String(y),start:`${y}-01-01`,end:`${y}-12-31`,year:y};
 }
 const m=$("#rmonth").value||monthKey();$("#rmonth").value=m;
 const [y,mo]=m.split("-").map(Number),last=new Date(y,mo,0).getDate();
 return {mode,key:m,label:m,start:`${m}-01`,end:`${m}-${String(last).padStart(2,"0")}`,year:y};
}
function drawRep(){
 const range=reportRange();
 const need=(new Date().getFullYear()-range.year)*12+new Date().getMonth()+2-(range.mode==="month"?Number(range.key.slice(5)):1);
 if(need>back){back=need;subRec();}
 const A=D.accounts,sm=l=>l.reduce((s,a)=>s+a.balance,0),I={},X={},byMonth={};let ti=0,te=0;
 const selected=D.records.filter(r=>{const d=day(r);return d>=range.start&&d<=range.end&&r.type!=="transfer"});
 selected.forEach(r=>{const o=r.type==="income"?I:X;o[r.category]=(o[r.category]||0)+r.amount;if(r.type==="income")ti+=r.amount;else te+=r.amount;const k=day(r).slice(0,7);if(!byMonth[k])byMonth[k]={income:0,expense:0};byMonth[k][r.type]+=r.amount});
 const li=(a,b,c,x)=>`<li><span>${a}${c?`<small>${c}</small>`:""}</span><b class="${x||""}">${b}</b></li>`,H=t=>`<h3>${t}</h3>`,nl=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,v])=>li(esc(k),fmt(v))).join("");
 const pr=a=>{const z=D.scheduled.find(x=>x.toId===a.id);return z?esc(z.freq)+" "+fmt(z.amount)+", "+sline(z):""};
 const dep=A.filter(a=>["Savings","Current","DPS (recurring deposit)","Fixed deposit"].includes(a.type)),ln=A.filter(a=>DEBT.includes(a.type));
 const stockValueCents=(cur==="BDT"&&stockPulseSnapshot?.missingPrices===0)?cents(stockPulseSnapshot?.currentValue||0):0,ast=A.reduce((s,a)=>a.balance>0?s+a.balance:s,0)+stockValueCents,dbt=sm(A)-A.reduce((s,a)=>a.balance>0?s+a.balance:s,0),net=ti-te,rate=ti?Math.round(net/ti*100):0;
 const catRows=Object.entries(X).sort((a,b)=>b[1]-a[1]);
 const trend=range.mode==="year"?Object.entries(byMonth).sort((a,b)=>a[0].localeCompare(b[0])).map(([k,v])=>li(esc(k),fmt(v.income-v.expense),`Income ${fmt(v.income)} · Expense ${fmt(v.expense)}`,v.income>=v.expense?"income":"expense")).join(""):"";
 $("#rep").innerHTML=`<div class="report-title"><p class="eyebrow">MONEY TRACKER · FINANCIAL SUMMARY</p><h2>${range.mode==="year"?"Yearly":"Monthly"} report · ${esc(range.label)}</h2><p class="hint">${selected.length} income / expense transactions included · ${cur}</p></div>`+(D.records.length>=1000?`<p class="hint">The report reached the 1,000-transaction loading cap. Narrow the report period to review a smaller range.</p>`:"")
 +H("Income and expense overview")+`<div class="report-kpis"><div><small>Total income</small><b class="income">${fmt(ti)}</b></div><div><small>Total expenses</small><b class="expense">${fmt(te)}</b></div><div><small>Net cash flow</small><b class="${net>=0?"income":"expense"}">${fmt(net)}</b></div><div><small>Saving rate</small><b>${rate}%</b></div></div>`
 +H("Expense by category")+donut(catRows)
 +(range.mode==="year"?H("Monthly cash flow")+`<ul>${trend||"<li>No transactions in this year.</li>"}</ul>`:"")
 +H("Income by category")+`<ul>${nl(I)||"<li>No income in this period.</li>"}</ul>`
 +H("Expense by category details")+`<ul>${nl(X)||"<li>No expenses in this period.</li>"}</ul>`
 +H("Budget performance")+`<ul>${D.budgets.map(b=>{const v=b.cat==="Total"?te:X[b.cat]||0,remain=b.limit-v;return li(esc(b.cat)+bar(v/b.limit*100,v>b.limit),fmt(remain),`${fmt(v)} spent of ${fmt(b.limit)} · ${Math.round(v/b.limit*100)}% used${v>b.limit?" · over budget":" remaining"}`,v>b.limit?"expense":"")}).join("")||"<li>No budgets set.</li>"}</ul>`
 +H("Current account snapshot")+`<p class="hint">Balances below are current balances, not historical balances for the selected report period.</p><ul>${li("Assets",fmt(ast))}${stockValueCents?li("StockPulse Portfolio",fmt(stockValueCents),"Read-only linked portfolio"):""}${li("Debts",fmt(-dbt),"","expense")}${li("Current net worth",fmt(ast+dbt),"","tot")}${li("Deposits",fmt(sm(dep)))}${li("Accounts",A.length)}${li("Institutions",D.institutions.length)}</ul>`
 +H("By institution")+`<ul>${D.institutions.map(i=>{const l=A.filter(a=>a.instId===i.id);return li(esc(i.name),fmt(sm(l)),esc(i.kind)+", "+l.length+" accounts")}).join("")||"<li>No institutions.</li>"}</ul>`
 +H("By account")+`<ul>${A.map(a=>li(esc(nameOf(a.id)),fmt(a.balance),esc(a.type||"")+(a.num?", "+esc(a.num):""),a.balance<0?"expense":"")).join("")||"<li>No accounts.</li>"}</ul>`
 +H("Deposit summary")+`<ul>${dep.map(a=>li(esc(a.name),fmt(a.balance),esc(a.type)+(pr(a)?", "+pr(a):""))).join("")||"<li>No deposit accounts.</li>"}</ul>`
 +H("Loan and credit card summary")+`<ul>${ln.map(a=>li(esc(a.name),fmt(-a.balance),esc(a.type)+(pr(a)?", "+pr(a):""),"expense")).join("")||"<li>No loans or cards.</li>"}</ul>`
 +H("Money lent / receivables")+`<ul>${A.filter(a=>a.type==="Loan Receivable").map(a=>li(esc(a.name),fmt(a.balance),esc(a.accountMeta?.borrowerName||"Borrower not specified")+(a.accountMeta?.dueDate?" · Due "+esc(a.accountMeta.dueDate):""),"income")).join("")||"<li>No loan receivables.</li>"}</ul>`
 +H("Money borrowed / payables")+`<ul>${A.filter(a=>a.type==="Loan Payable").map(a=>li(esc(a.name),fmt(-a.balance),esc(a.accountMeta?.lenderName||"Lender not specified")+(a.accountMeta?.dueDate?" · Due "+esc(a.accountMeta.dueDate):""),"expense")).join("")||"<li>No loan payables.</li>"}</ul>`;
 if(recHasMore)$("#rep").insertAdjacentHTML("afterbegin","<p class='hint'>More transactions are available. Load older records in the Records tab before relying on report totals.</p>");
}
const refreshReport=()=>drawRep();
$("#rperiod").onchange=()=>{const y=new Date().getFullYear();$("#rmonth").hidden=$("#rperiod").value==="year";$("#ryear").hidden=$("#rperiod").value!=="year";if($("#rperiod").value==="year")$("#ryear").value=y;refreshReport()};
$("#rmonth").onchange=refreshReport;$("#ryear").onchange=refreshReport;
$("#rcsv").onclick=()=>{const range=reportRange(),rows=[["period","type","category","account","to_account","amount","note"],...D.records.filter(r=>day(r)>=range.start&&day(r)<=range.end).map(r=>[day(r),r.type,r.category||"",nameOf(r.accountId),r.toAccountId?nameOf(r.toAccountId):"",r.amount/100,r.note||""])],q=c=>'"'+String(c).replace(/"/g,'""')+'"';dl(new Blob([rows.map(r=>r.map(q).join(",")).join("\n")],{type:"text/csv;charset=utf-8"}),`money-report-${range.key}.csv`)};

const stmtDateDefaults=()=>{const today=localDate(),m=today.slice(0,7);$("#stmtFrom").value=m+"-01";$("#stmtTo").value=today;};
stmtDateDefaults();
function buildStatement(){
 const from=$("#stmtFrom").value,to=$("#stmtTo").value,accountId=$("#stmtAccount").value,type=$("#stmtType").value,category=$("#stmtCategory").value,txnType=$("#stmtTxnType").value,q=$("#stmtSearch").value.trim().toLowerCase();
 if(!from||!to||from>to)throw new Error("Choose a valid From date and To date.");
 if(type==="account"&&!accountId)throw new Error("Choose a specific account for an Account Statement.");
 const matchesAccount=r=>!accountId||r.accountId===accountId||r.toAccountId===accountId;
 let records=D.records.filter(r=>day(r)>=from&&day(r)<=to&&matchesAccount(r)&&(!category||r.category===category)&&(!txnType||r.type===txnType)&&(!q||String(r.note||"").toLowerCase().includes(q)));
 if(type==="income")records=records.filter(r=>r.type==="income");
 if(type==="expense")records=records.filter(r=>r.type==="expense");
 if(type==="transfer")records=records.filter(r=>r.type==="transfer");
 if(type==="summary")records=records.filter(r=>r.type==="income"||r.type==="expense");
 records.sort((a,b)=>day(a).localeCompare(day(b))||((a.createdAt?.seconds||0)-(b.createdAt?.seconds||0)));
 const movement=(r,id)=>r.type==="transfer"?(r.accountId===id?-r.amount:r.toAccountId===id?r.amount:0):r.accountId!==id?0:r.type==="income"?r.amount:-r.amount;
 let opening=null,closing=null,running=null;
 if(accountId){
  const acc=D.accounts.find(a=>a.id===accountId);if(!acc)throw new Error("Selected account was not found.");
  const after=D.records.filter(r=>day(r)>to).reduce((s,r)=>s+movement(r,accountId),0);
  const allPeriod=D.records.filter(r=>day(r)>=from&&day(r)<=to).sort((a,b)=>day(a).localeCompare(day(b))||((a.createdAt?.seconds||0)-(b.createdAt?.seconds||0)));
  const periodMovement=allPeriod.reduce((s,r)=>s+movement(r,accountId),0);
  closing=acc.balance-after;opening=closing-periodMovement;running=opening;
 }
 const runningBalances={};
 if(accountId){let b=opening;D.records.filter(r=>day(r)>=from&&day(r)<=to).sort((a,c)=>day(a).localeCompare(day(c))||((a.createdAt?.seconds||0)-(c.createdAt?.seconds||0))).forEach(r=>{b+=movement(r,accountId);runningBalances[r.id]=b;});}
 const rows=records.map(r=>{
  const change=accountId?movement(r,accountId):0;
  const inAmount=accountId?(change>0?change:0):(r.type==="income"||r.type==="transfer"?r.amount:0);
  const outAmount=accountId?(change<0?-change:0):(r.type==="expense"||r.type==="transfer"?r.amount:0);
  return {date:day(r),id:r.id,type:r.type,category:r.category||"",account:nameOf(r.accountId),toAccount:r.toAccountId?nameOf(r.toAccountId):"",description:r.note||"",moneyIn:inAmount,moneyOut:outAmount,balance:accountId?runningBalances[r.id]:null};
 });
 const title=({account:"Account Statement",income:"Income Statement",expense:"Expense Statement",summary:"Income & Expense Summary",transfer:"Transfer Statement",all:"All Transactions"})[type];
 return {from,to,accountId,accountName:accountId?nameOf(accountId):"All accounts",title,rows,opening,closing,totalIn:rows.reduce((s,r)=>s+r.moneyIn,0),totalOut:rows.reduce((s,r)=>s+r.moneyOut,0),currency:cur};
}
function statementHtml(s){
 const body=s.rows.map(r=>`<tr><td>${esc(r.date)}</td><td>${esc(r.type)}</td><td>${esc(r.category)}</td><td>${esc(r.account)}</td><td>${esc(r.toAccount)}</td><td>${esc(r.description)}</td><td class="num">${r.moneyIn?fmt(r.moneyIn):"—"}</td><td class="num">${r.moneyOut?fmt(r.moneyOut):"—"}</td><td class="num">${r.balance===null?"—":fmt(r.balance)}</td></tr>`).join("");
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${s.title}</title><style>body{font:13px system-ui;max-width:1100px;margin:24px auto;padding:0 16px;color:#172337}h1{margin-bottom:4px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #dce2e8;padding:7px;text-align:left}.num{text-align:right;white-space:nowrap}.summary{display:flex;gap:24px;flex-wrap:wrap;margin:18px 0}@media print{body{margin:0;max-width:none}}</style><h1>Money Tracker · ${s.title}</h1><p>${s.from} to ${s.to} · ${esc(s.accountName)} · ${esc(s.currency)}</p>${s.opening===null?"":`<p>Opening balance: ${fmt(s.opening)} ${s.currency} · Closing balance: ${fmt(s.closing)} ${s.currency}</p>`}<div class="summary"><b>Money in: ${fmt(s.totalIn)} ${s.currency}</b><b>Money out: ${fmt(s.totalOut)} ${s.currency}</b><b>Transactions: ${s.rows.length}</b></div><table><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Account</th><th>To account</th><th>Description / note</th><th>Money in</th><th>Money out</th><th>Running balance</th></tr></thead><tbody>${body||'<tr><td colspan="9">No transactions found for these filters.</td></tr>'}</tbody></table></html>`;
}
function statementCsv(s){
 const data=[["Statement",s.title],["From",s.from],["To",s.to],["Account",s.accountName],["Opening balance",s.opening===null?"":s.opening/100],["Closing balance",s.closing===null?"":s.closing/100],[],["Date","Transaction ID","Type","Category","Account","To account","Description / note","Money in","Money out","Running balance"],...s.rows.map(r=>[r.date,r.id,r.type,r.category,r.account,r.toAccount,r.description,r.moneyIn/100,r.moneyOut/100,r.balance===null?"":r.balance/100])];
 const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';return data.map(row=>row.map(q).join(",")).join("\n");
}
function runStatementExport(kind){
 try{const s=buildStatement(),docHtml=statementHtml(s);$("#stmtStatus").textContent=`${s.rows.length} transactions · ${s.title} · ${s.from} to ${s.to}`+(recHasMore?" · Some older records are not loaded. Load older records in Records before treating this as a complete historical statement.":"");
  const filename=`money-statement-${s.from}-to-${s.to}`;
  if(kind==="csv")dl(new Blob(["\ufeff"+statementCsv(s)],{type:"text/csv;charset=utf-8"}),filename+".csv");
  else if(kind==="html")dl(new Blob([docHtml],{type:"text/html;charset=utf-8"}),filename+".html");
  else{const w=window.open("","_blank");if(!w)throw new Error("Allow pop-ups to print the PDF statement.");w.document.open();w.document.write(docHtml.replace("</body>","<script>window.print();</script></body>"));w.document.close();}
 }catch(e){$("#stmtStatus").textContent=e.message;alert(e.message);}
}
$("#stmtPdf").onclick=()=>runStatementExport("pdf");
$("#stmtCsv").onclick=()=>runStatementExport("csv");
$("#stmtHtml").onclick=()=>runStatementExport("html");


function editAcc(a){ea=a.id;$("#ainst").value=a.instId||"";$("#atype").value=a.type||TYPES[0];$("#aname").value=a.name;$("#anum").value=a.num||"";$("#abal").value=Math.abs(a.balance)/100;$("#aliabilityTerm").value=a.liabilityTerm||"short";$("#aMonthlyPayment").value=a.monthlyPaymentCents?String(a.monthlyPaymentCents/100):"";updateLiabilityFields();fillAccountMeta(a.accountMeta||{});$("#accForm").hidden=false;$("#addAcc").textContent="Update account";$("#acancel").hidden=$("#adel").hidden=false;scrollTo(0,0)}
const endAcc=()=>{$("#accForm").hidden=true;ea=null;["aname","anum","abal","aMonthlyPayment"].forEach(i=>$("#"+i).value="");$("#aliabilityTerm").value="short";updateLiabilityFields();$("#addAcc").textContent="Add account";$("#acancel").hidden=$("#adel").hidden=true};
function editSch(s){es=s.id;$("#sname").value=s.name;$("#samt").value=s.amount/100;$("#sfrom").value=s.fromId||"";$("#sto").value=s.toId||"";$("#scat").value=s.cat;$("#sfreq").value=s.freq;$("#sdate").value=s.next;$("#stotal").value=s.total||0;$("#sdone").value=s.done||0;$("#addSch").textContent="Update schedule";$("#scancel").hidden=false;scrollTo(0,0)}
const endSch=()=>{es=null;$("#sname").value=$("#samt").value="";$("#stotal").value=$("#sdone").value=0;$("#addSch").textContent="Add schedule";$("#scancel").hidden=true};
$("#acancel").onclick=endAcc;
$("#showInst").onclick=()=>$("#instForm").hidden=!$("#instForm").hidden;
const newAcc=id=>{endAcc();$("#accForm").hidden=false;$("#ainst").value=id;scrollTo(0,0)};
const dl=(b,n)=>{const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=n;a.click()},NAMES=["institutions","accounts","scheduled","budgets","records"];
$("#rdl").onclick=()=>{const range=reportRange();dl(new Blob([`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Money report ${range.label}</title><style>body{font:15px system-ui;max-width:760px;margin:24px auto;padding:0 16px;color:#172337}ul{list-style:none;padding:0}li{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #ddd;padding:8px 0}small{display:block;color:#667085}.bar{display:none}.dn{display:flex;gap:12px;flex-wrap:wrap}.dn svg{width:150px}.sw{display:inline-block;width:10px;height:10px;margin:0 6px}.expense{color:#b42318}.income{color:#087f68}.report-kpis{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.report-kpis>div{border:1px solid #ddd;border-radius:12px;padding:12px}.report-kpis small,.report-kpis b{display:block}</style><h1>Money Tracker</h1>${$("#rep").innerHTML}</html>`],{type:"text/html"}),`money-report-${range.key}.html`)};
$("#rpr").onclick=()=>{const old=document.title,range=reportRange();document.title=`Money Tracker Report ${range.label}`;document.body.classList.add("print-report");const done=()=>{document.title=old;document.body.classList.remove("print-report");window.removeEventListener("afterprint",done)};window.addEventListener("afterprint",done,{once:true});print();setTimeout(done,30000)};
$("#bak").onclick=async()=>{try{const j={app:"mywallet",currency:cur};for(const n of[...NAMES,...EXTRA])j[n]=(await getDocs(ucol(n))).docs.map(d=>({id:d.id,...Object.fromEntries(Object.entries(d.data()).map(([k,v])=>[k,v&&v.toDate?{__t:v.toDate().toISOString()}:v]))}));dl(new Blob([JSON.stringify(j)],{type:"application/json"}),"wallet-backup-"+localDate()+".json")}catch(e){bad(e)}};
// Version 2.0 cloud backup: chunked documents stay below Firestore's 1 MiB document limit.
const CLOUD_BACKUPS="cloudBackups",CLOUD_CHUNK_CHARS=180000,CLOUD_CHUNKS_PER_BATCH=10;
const encodeBackupValue=v=>v instanceof Timestamp?{__t:v.toDate().toISOString()}:Array.isArray(v)?v.map(encodeBackupValue):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encodeBackupValue(x)])):v;
const decodeBackupValue=v=>Array.isArray(v)?v.map(decodeBackupValue):v&&typeof v==="object"?(typeof v.__t==="string"?Timestamp.fromDate(new Date(v.__t)):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,decodeBackupValue(x)]))):v;
async function collectBackup(){const j={app:"mywallet",schemaVersion:2,currency:cur,createdAtISO:new Date().toISOString()};for(const n of[...NAMES,...EXTRA])j[n]=(await getDocs(ucol(n))).docs.map(d=>({id:d.id,...encodeBackupValue(d.data())}));return j;}
async function createCloudBackup(kind="manual"){
 if(!uid||!navigator.onLine)throw new Error("Connect to the internet and sign in before creating a cloud backup.");
 const data=JSON.stringify(await collectBackup()),parts=[];for(let i=0;i<data.length;i+=CLOUD_CHUNK_CHARS)parts.push(data.slice(i,i+CLOUD_CHUNK_CHARS));
 const ref=doc(ucol(CLOUD_BACKUPS));await setDoc(ref,{status:"uploading",kind,chunkCount:parts.length,sizeBytes:new Blob([data]).size,createdAt:serverTimestamp(),createdAtMs:Date.now(),schemaVersion:2});
 try{for(let i=0;i<parts.length;i+=CLOUD_CHUNKS_PER_BATCH){const batch=writeBatch(db);parts.slice(i,i+CLOUD_CHUNKS_PER_BATCH).forEach((part,j)=>batch.set(doc(collection(ref,"chunks"),String(i+j).padStart(6,"0")),{index:i+j,payload:part}));await batch.commit();}
  await updateDoc(ref,{status:"complete",completedAt:serverTimestamp()});
 }catch(e){try{await updateDoc(ref,{status:"failed",errorAt:serverTimestamp()})}catch(_){}throw e;}
 try{await pruneCloudBackups()}catch(e){console.warn("Cloud backup retention cleanup could not finish",e)}return ref.id;
}
async function pruneCloudBackups(){const snap=await getDocs(query(ucol(CLOUD_BACKUPS),orderBy("createdAt","desc"))),complete=snap.docs.filter(d=>d.data().status==="complete"),keep=new Set(complete.slice(0,4).map(d=>d.id)),old=snap.docs.filter(d=>{const x=d.data();return (x.status==="complete"&&!keep.has(d.id))||x.status==="failed"||(x.status==="uploading"&&Date.now()-(x.createdAtMs||0)>864e5)});for(const d of old){const count=Math.max(0,Math.min(100000,Number(d.data().chunkCount)||0));for(let i=0;i<count;i+=450){const b=writeBatch(db);for(let j=i;j<Math.min(count,i+450);j++)b.delete(doc(collection(d.ref,"chunks"),String(j).padStart(6,"0")));await b.commit();}await deleteDoc(d.ref);}}
async function maybeAutoCloudBackup(){if(autoBackupStarted||!uid||!navigator.onLine)return;autoBackupStarted=true;const lk="mw:bk:"+uid;if(Date.now()-(+localStorage.getItem(lk)||0)<30*864e5)return;try{const latest=await getDocs(query(ucol(CLOUD_BACKUPS),orderBy("createdAt","desc"),limit(1)));const d=latest.docs[0]?.data();if(d?.status==="complete"&&Date.now()-(d.createdAtMs||0)<30*864e5){localStorage.setItem(lk,d.createdAtMs||Date.now());return}const id=await createCloudBackup("automatic");localStorage.setItem(lk,Date.now());$("#cloudStatus").textContent="Automatic cloud backup completed · "+new Date().toLocaleString();}catch(e){$("#cloudStatus").textContent="Automatic backup not completed: "+(e.message||"Please try again later.");} }
window.addEventListener("online",()=>{autoBackupStarted=false;maybeAutoCloudBackup()});
$("#cloudBackup").onclick=async()=>{if(!isOnline()){alert(lang==="bn"?"ক্লাউড ব্যাকআপের জন্য ইন্টারনেট প্রয়োজন।":"Cloud backup requires an internet connection.");return;}const b=$("#cloudBackup");b.disabled=true;$("#cloudStatus").textContent=lang==="bn"?"ক্লাউড ব্যাকআপ তৈরি হচ্ছে…":"Creating cloud backup…";try{const id=await createCloudBackup("manual");$("#cloudStatus").textContent=lang==="bn"?"ক্লাউড ব্যাকআপ সফল হয়েছে।":"Cloud backup completed successfully.";alert(lang==="bn"?"ক্লাউড ব্যাকআপ সম্পন্ন।":"Cloud backup completed.");}catch(e){bad(e);$("#cloudStatus").textContent=(lang==="bn"?"ক্লাউড ব্যাকআপ ব্যর্থ: ":"Cloud backup failed: ")+(e.message||e);}finally{b.disabled=false;}};
// Commit restore writes in bounded batches to stay below Firestore request-size limits.
async function commitRestoreJobs(jobs){
 let i=0;
 while(i<jobs.length){
  const batch=writeBatch(db);let count=0,bytes=0;
  while(i<jobs.length&&count<200){
   const size=new Blob([JSON.stringify(jobs[i].data)]).size+1024;
   if(size>900*1024)throw new Error("A backup item is too large to restore safely (maximum about 900 KiB per item).");
   if(count&&bytes+size>6*1024*1024)break;
   batch.set(jobs[i].ref,jobs[i].data);bytes+=size;count++;i++;
  }
  await batch.commit();
 }
}
async function restoreLatestCloudBackup(){if(!uid||!navigator.onLine)return alert("Connect to the internet first.");const snap=await getDocs(query(ucol(CLOUD_BACKUPS),orderBy("createdAt","desc"))),backup=snap.docs.find(d=>d.data().status==="complete");if(!backup)return alert("No completed cloud backup was found.");const meta=backup.data(),chunks=await getDocs(query(collection(backup.ref,"chunks"),orderBy("index")));if(chunks.size!==meta.chunkCount||chunks.docs.some((d,i)=>d.data().index!==i||typeof d.data().payload!=="string"))throw new Error("Cloud backup is incomplete. Your current data has not been changed.");const raw=chunks.docs.map(d=>d.data().payload).join(""),j=JSON.parse(raw),allowed=[...NAMES,...EXTRA];if(!j||j.app!=="mywallet"||!allowed.every(n=>Array.isArray(j[n])))throw new Error("Cloud backup validation failed. Your current data has not been changed.");
 const jobs=[];for(const n of allowed)for(const x of j[n]){if(!x||typeof x.id!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(x.id))throw new Error("Cloud backup contains an invalid item ID.");const{id,...rawData}=x;jobs.push({ref:uref(n,id),data:decodeBackupValue(rawData)});}
 if(!confirm("Restore the latest cloud backup? Matching IDs will be overwritten; all existing items not present in this backup will remain. Your current data will not be deleted."))return;
 await commitRestoreJobs(jobs);if(typeof j.currency==="string"&&/^[A-Z]{3}$/.test(j.currency)){cur=j.currency;await setDoc(uref(),{currency:cur,onboarded:true},{merge:true});}alert("Cloud restore completed. Reloading your wallet.");location.reload();
}
$("#cloudRestore").onclick=()=>{if(!isOnline()){alert(lang==="bn"?"ক্লাউড রিস্টোরের জন্য ইন্টারনেট প্রয়োজন।":"Cloud restore requires an internet connection.");return;}restoreLatestCloudBackup().catch(bad);};
$("#rbtn").onclick=()=>$("#restore").click();
$("#restore").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{
const j=JSON.parse(await f.text()),allowed=["institutions","accounts","scheduled","budgets","records"];
if(!j||j.app!=="mywallet"||!allowed.every(n=>Array.isArray(j[n])))throw new Error("This is not a valid My Wallet backup.");
const ids=new Set();
for(const n of[...allowed,...EXTRA])for(const x of j[n]||[]){
 if(!x||typeof x!=="object"||typeof x.id!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(x.id))throw new Error("Backup contains an invalid item ID.");
 const key=n+"/"+x.id;if(ids.has(key))throw new Error("Backup contains duplicate IDs.");ids.add(key);
 if(n==="records"&&(!Number.isSafeInteger(x.amount)||x.amount<=0||!["income","expense","transfer"].includes(x.type)))throw new Error("Backup contains an invalid transaction.");
 if(n==="accounts"&&!Number.isSafeInteger(x.balance))throw new Error("Backup contains an invalid account balance.");
 if(n==="scheduled"&&(!Number.isSafeInteger(x.amount)||x.amount<=0||typeof x.next!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x.next)))throw new Error("Backup contains an invalid schedule.");
 if(n==="budgets"&&(!Number.isSafeInteger(x.limit)||x.limit<=0))throw new Error("Backup contains an invalid budget.");
}
if(!confirm("Restore this validated backup? Items with matching IDs will be overwritten. Existing items not present in the backup will remain."))return;
const jobs=[];for(const n of[...allowed,...EXTRA])for(const x of j[n]||[]){const{id,...raw}=x;const d=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,v&&v.__t?Timestamp.fromDate(new Date(v.__t)):v]));jobs.push({ref:uref(n,id),data:d});}
await commitRestoreJobs(jobs);
if(typeof j.currency==="string"&&/^[A-Z]{3}$/.test(j.currency)){cur=j.currency;await setDoc(uref(),{currency:cur,onboarded:true},{merge:true});}
alert("Restore complete. Reloading your wallet...");location.reload();
}catch(er){bad(er)}finally{e.target.value=""}};$("#scancel").onclick=endSch;
$("#adel").onclick=()=>{if(D.scheduled.some(s=>s.fromId===ea||s.toId===ea))return alert("This account is used in a schedule. Delete or change the schedule first.");if(D.records.some(r=>r.accountId===ea||r.toAccountId===ea))return alert("This account has transaction history. Keep it to preserve your financial records; you can rename it instead.");if(confirm("Delete this account?"))deleteDoc(uref("accounts",ea)).then(endAcc).catch(bad)};
$("#type").onchange=()=>{const t=$("#type").value==="transfer";$("#toPicker").hidden=!t;$("#cat").hidden=t;};$("#type").onchange();
$("#save").onclick=()=>{const type=$("#type").value,amount=cents($("#amt").value);
if(amount<=0||!Number.isSafeInteger(amount))return alert("Enter a valid amount greater than zero (maximum supported amount is limited for safe calculations).");if(!$("#date").value)return alert("Choose a transaction date.");if(!D.accounts.length)return alert("Add an account first.");
if(type==="transfer"&&$("#from").value===$("#to").value)return alert("Choose two different accounts.");
const r={type,amount,accountId:$("#from").value,category:type==="transfer"?"":$("#cat").value,note:$("#note").value,date:Timestamp.fromDate(new Date($("#date").value))};
if(type==="transfer")r.toAccountId=$("#to").value;
(er?applyEdit(D.records.find(x=>x.id===er),r,er):apply(r,1,t=>t.set(doc(ucol("records")),{...r,createdAt:serverTimestamp()}))).then(endRec).catch(bad);};
$("#addInst").onclick=()=>{if($("#iname").value.trim())add("institutions",{name:$("#iname").value.trim(),kind:$("#ikind").value}).then(()=>$("#iname").value="").catch(bad)};
function updateLiabilityFields(){
 const type=$("#atype").value,debt=DEBT.includes(type),fields=ACCOUNT_META_FIELDS[type]||[];
 $("#liabilityFields").hidden=!debt;$("#aMonthlyWrap").hidden=!debt||$("#aliabilityTerm").value!=="long";
 const box=$("#accountTypeFields");
 box.hidden=!fields.length;
 box.innerHTML=fields.map(([key,label,kind,extra])=>{
   const id="am_"+key;
   if(kind==="select")return `<label>${esc(label)}<select id="${id}">${extra.split(",").map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join("")}</select></label>`;
   return `<label>${esc(label)}<input id="${id}" type="${kind}" ${kind==="number"?`min="0" step="${extra}"`:""}></label>`;
 }).join("");
 if(fields.length)box.insertAdjacentHTML("afterbegin",'<p class="hint" style="grid-column:1/-1">Optional details for this account type. The account balance above remains the value used in your overall totals; avoid entering the same asset twice.</p>');
 if(type==="Loan Receivable")box.insertAdjacentHTML("afterbegin",'<p class="hint" style="grid-column:1/-1">This account automatically appears in Lend & Borrow. Enter the outstanding amount as a positive balance. Transfer money from your bank/cash account into this account when lending; transfer repayments back to your bank/cash account. Do not add the same loan again in the manual Lend & Borrow form.</p>');
 if(type==="Loan Payable")box.insertAdjacentHTML("afterbegin",'<p class="hint" style="grid-column:1/-1">This account automatically appears in Lend & Borrow and is counted as a liability. You can create this account with an opening balance of 0.00. When the lender disburses money, transfer it from this Loan Payable account to your bank/cash account; the payable becomes negative and your bank balance increases. Transfer repayments from your bank/cash account back to this account. Do not add the same borrowing again in the manual Lend & Borrow form.</p>');
}
function readAccountMeta(){
 const type=$("#atype").value,meta={};
 (ACCOUNT_META_FIELDS[type]||[]).forEach(([key,,kind])=>{const el=$("#am_"+key);if(!el)return;const v=el.value;if(v!=="")meta[key]=kind==="number"?Number(v):v;});
 return meta;
}
function fillAccountMeta(meta={}){
 Object.entries(meta||{}).forEach(([key,value])=>{const el=$("#am_"+key);if(el&&value!==undefined&&value!==null)el.value=String(value);});
}
$("#cashflow").addEventListener("click",e=>{
 const bar=e.target.closest("[data-flow][data-month]");if(!bar)return;
 const month=bar.dataset.month,kind=bar.dataset.flow;
 const amount=D.records.filter(r=>r.type===kind&&day(r).slice(0,7)===month).reduce((s,r)=>s+r.amount,0);
 const label=kind==="income"?"Income":"Expense";
 $("#cashflowDetail").textContent=`${new Date(month+"-02T00:00:00").toLocaleDateString(undefined,{month:"long",year:"numeric"})} · ${label}: ${fmt(amount)} ${cur}`;
});
$("#cashflow").addEventListener("keydown",e=>{
 if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-flow][data-month]")){e.preventDefault();e.target.dispatchEvent(new MouseEvent("click",{bubbles:true}));}
});
$("#atype").addEventListener("change",updateLiabilityFields);$("#aliabilityTerm").addEventListener("change",updateLiabilityFields);updateLiabilityFields();
$("#addAcc").onclick=()=>{if(!$("#ainst").value||!$("#aname").value.trim())return alert("Add an institution and enter an account name.");const t=$("#atype").value,b=Math.abs(cents($("#abal").value)),d={instId:$("#ainst").value,type:t,name:$("#aname").value.trim(),num:$("#anum").value.trim(),balance:DEBT.includes(t)?-b:cents($("#abal").value),accountMeta:readAccountMeta()};
if(DEBT.includes(t)){d.liabilityTerm=$("#aliabilityTerm").value;d.monthlyPaymentCents=d.liabilityTerm==="long"?Math.max(0,cents($("#aMonthlyPayment").value)):0;}
Promise.resolve(ea?updateDoc(uref("accounts",ea),d):add("accounts",d)).then(endAcc).catch(bad)};
$("#addSch").onclick=()=>{const a=cents($("#samt").value);if(a<=0||!$("#sname").value.trim()||(!$("#sfrom").value&&!$("#sto").value)||$("#sfrom").value===$("#sto").value||!$("#sdate").value)return alert("Enter a name, an amount, a next due date, and different From and To accounts (leave From empty for income, To empty for an expense).");
const d={name:$("#sname").value.trim(),amount:a,fromId:$("#sfrom").value,toId:$("#sto").value,cat:$("#scat").value,freq:$("#sfreq").value,next:$("#sdate").value,total:Math.max(0,parseInt($("#stotal").value)||0),done:Math.max(0,parseInt($("#sdone").value)||0)};
Promise.resolve(es?updateDoc(uref("scheduled",es),d):add("scheduled",d)).then(endSch).catch(bad)};
$("#addBud").onclick=()=>{const l=cents($("#blim").value),ex=D.budgets.find(b=>b.cat===$("#bcat").value);if(l>0)Promise.resolve(ex?updateDoc(uref("budgets",ex.id),{limit:l}):add("budgets",{cat:$("#bcat").value,limit:l})).then(()=>$("#blim").value="").catch(bad)};
$("#forgot").onclick=()=>{const m=$("#email").value.trim();if(!m)return err({message:"Enter your email above first."});sendPasswordResetEmail(auth,m).then(()=>err({message:"Password reset email sent. Check your inbox and spam folder."})).catch(err)};
$("#pwreset").onclick=()=>auth.currentUser?.email&&sendPasswordResetEmail(auth,auth.currentUser.email).then(()=>alert("Password reset email sent.")).catch(bad);
$("#setb").onclick=()=>{tab("set");loadMsgs()};$("#more").onclick=()=>{if(fr.length>lim){lim+=50;draw();}else loadOlderRecords()};
$("#addCat").onclick=()=>{const n=$("#cname").value.trim();if(!n||cats().some(c=>c.toLowerCase()===n.toLowerCase()))return alert("Enter a new category name.");add("categories",{name:n}).then(()=>$("#cname").value="").catch(bad)};
$("#delAll").onclick=async()=>{if(prompt("This permanently deletes your account and ALL your data. Type DELETE to confirm.")!=="DELETE")return;const u=auth.currentUser;if(Date.now()-new Date(u.metadata.lastSignInTime)>4*60*1000)return alert("For security, sign out, sign in again, then retry within a few minutes.");
try{subs.forEach(f=>f());subs=[];const cloud=await getDocs(ucol(CLOUD_BACKUPS));for(const backup of cloud.docs){const count=Math.max(0,Math.min(100000,Number(backup.data().chunkCount)||0));for(let i=0;i<count;i+=450){const b=writeBatch(db);for(let j=i;j<Math.min(count,i+450);j++)b.delete(doc(collection(backup.ref,"chunks"),String(j).padStart(6,"0")));await b.commit()}await deleteDoc(backup.ref)}for(const n of[...NAMES,...EXTRA]){const s=await getDocs(ucol(n));for(let i=0;i<s.docs.length;i+=450){const b=writeBatch(db);s.docs.slice(i,i+450).forEach(d=>b.delete(d.ref));await b.commit()}}try{const ms=await getDocs(query(collection(db,"messages"),where("uid","==",uid),limit(50)));for(const d of ms.docs)await deleteDoc(d.ref)}catch(e){}try{await deleteDoc(doc(db,"profiles",uid))}catch(e){}await deleteDoc(uref());await deleteUser(u);Object.keys(localStorage).filter(k=>k.startsWith("mw")&&k.includes(uid)).forEach(k=>localStorage.removeItem(k));alert("Your account and data were deleted.")}catch(e){bad(e)}};
let tt;const toast=(m,undo)=>{const e=$("#toast");e.innerHTML=esc(m)+(undo?' <button id="undo">Undo</button>':"");e.hidden=false;if(undo)$("#undo").onclick=()=>{e.hidden=true;undo()};clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,7000)};
const bump=(col,id,field,cap,label)=>{const it=D[col].find(x=>x.id===id),v=cents(prompt(label));if(v<=0)return;updateDoc(uref(col,id),{[field]:Math.min(cap(it),it[field]+v)}).catch(bad)};
$("#addGoal").onclick=async()=>{const target=cents($("#gtarget").value),name=$("#gname").value.trim(),button=$("#addGoal");if(!name||target<=0)return alert("Enter a goal name and a target amount.");button.disabled=true;try{const pending=addDoc(ucol("goals"),{name,target,saved:0,createdAt:serverTimestamp()});if(!isOnline()){pending.catch(e=>{if(!$("#gname").value&&!$("#gtarget").value){$("#gname").value=name;$("#gtarget").value=String(target/100);}bad(e)});$("#gname").value=$("#gtarget").value="";toast("Goal saved on this device. It will sync when you are online.");}else{await pending;$("#gname").value=$("#gtarget").value="";toast("Goal saved.");}}catch(e){bad(e)}finally{button.disabled=false;}};
function editDebt(d){ed=d.id;$("#dwho").value=d.person||"";$("#ddir").value=d.dir||"lent";$("#damt").value=Math.max(0,(Number(d.amount)||0)-(Number(d.paid)||0))/100;$("#dnote").value=d.note||"";$("#dterm").value=d.repaymentTerm||"short";$("#dMonthlyPayment").value=d.monthlyPaymentCents?String(d.monthlyPaymentCents/100):"";updateDebtFields();$("#addDebt").textContent="Update debt";$("#dcancel").hidden=false;scrollTo(0,0)}
function endDebt(){$("#dwho").value=$("#damt").value=$("#dnote").value=$("#dMonthlyPayment").value="";$("#dterm").value="short";ed=null;$("#addDebt").textContent="Add";$("#dcancel").hidden=true;updateDebtFields()}
function updateDebtFields(){const borrowed=$("#ddir").value==="borrowed";$("#dRepayFields").hidden=!borrowed;$("#dMonthlyWrap").hidden=!borrowed||$("#dterm").value!=="long";}
$("#ddir").addEventListener("change",updateDebtFields);$("#dterm").addEventListener("change",updateDebtFields);updateDebtFields();
$("#addDebt").onclick=()=>{const a=cents($("#damt").value),n=$("#dwho").value.trim(),dir=$("#ddir").value;if(!n||a<=0)return alert("Enter a person and an amount.");const old=ed?D.debts.find(x=>x.id===ed):null,item={person:n,dir,amount:a+(old?.paid||0),paid:old?.paid||0,note:$("#dnote").value.trim()};if(dir==="borrowed"){item.repaymentTerm=$("#dterm").value;if(item.repaymentTerm==="long"){item.monthlyPaymentCents=cents($("#dMonthlyPayment").value);if(item.monthlyPaymentCents<=0)return alert("Enter the monthly installment for a long-term debt.");}else item.monthlyPaymentCents=0;}Promise.resolve(ed?updateDoc(uref("debts",ed),item):add("debts",item)).then(endDebt).catch(bad)};
$("#dcancel").onclick=endDebt;
const lk=()=>"mwpin:"+uid,H=async p=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("mw:"+uid+p)))].map(b=>b.toString(16).padStart(2,"0")).join("");
function lock(){if(uid&&localStorage.getItem(lk())){$("#lock").hidden=false;$("#pin").value="";$("#pinerr").textContent="";$("#pin").focus()}}
$("#unlock").onclick=async()=>{if(await H($("#pin").value)===localStorage.getItem(lk()))$("#lock").hidden=true;else $("#pinerr").textContent="Wrong PIN."};
$("#setpin").onclick=async()=>{const p=prompt("Choose a 4 to 8 digit PIN");if(!p)return;if(!/^\d{4,8}$/.test(p))return alert("PIN must be 4 to 8 digits.");localStorage.setItem(lk(),await H(p));alert("PIN saved on this device.")};
$("#rmpin").onclick=()=>{localStorage.removeItem(lk());alert("PIN removed.")};
$("#forgotpin").onclick=()=>{localStorage.removeItem(lk());$("#lock").hidden=true;signOut(auth)};
let hid=0;document.addEventListener("visibilitychange",()=>{if(document.hidden)hid=Date.now();else if(hid&&Date.now()-hid>30000)lock()});
document.onclick=e=>{const el=e.target.closest("[data-id],[data-s],[data-b],[data-a],[data-e],[data-n],[data-r],[data-i],[data-c],[data-g],[data-gd],[data-p],[data-dd],[data-de]"),d=el?el.dataset:{},r=D.records.find(x=>x.id===d.id);
if(r&&confirm("Delete this record? The balance will be restored."))apply(r,-1,t=>t.delete(uref("records",r.id))).then(()=>toast("Record deleted.",()=>{const{id,...x}=r;apply(x,1,t=>t.set(uref("records",id),x)).catch(bad)})).catch(bad);
if(d.s&&confirm("Delete this schedule?"))deleteDoc(uref("scheduled",d.s)).catch(bad);else if(d.e)editSch(D.scheduled.find(x=>x.id===d.e));
if(d.b)deleteDoc(uref("budgets",d.b)).catch(bad);if(d.c&&confirm("Delete this category? Existing records keep its name."))deleteDoc(uref("categories",d.c)).catch(bad);if(d.g)bump("goals",d.g,"saved",x=>x.target,"Amount to add to this goal:");if(d.de)editDebt(D.debts.find(x=>x.id===d.de));else if(d.dd&&confirm("Delete this entry?"))deleteDoc(uref("debts",d.dd)).catch(bad);else if(d.p)bump("debts",d.p,"paid",x=>x.amount,"Payment amount received or paid:");if(d.gd&&confirm("Delete this goal?"))deleteDoc(uref("goals",d.gd)).catch(bad);if(d.r)editRec(D.records.find(x=>x.id===d.r));if(d.i)editInst(d.i);if(d.n)newAcc(d.n);if(d.a)editAcc(D.accounts.find(x=>x.id===d.a));};

document.addEventListener("visibilitychange",()=>{if(!document.hidden&&uid&&L.accounts&&L.scheduled&&!dueBusy&&Date.now()-dueAt>60000){dueBusy=1;dueAt=Date.now();runDue().catch(()=>{}).finally(()=>dueBusy=0)}if(!document.hidden&&uid&&stockAuth.currentUser&&Date.now()-stockPulseLastSync>5*60*1000)refreshStockPulsePortfolio(false);});
async function loadSite(){const k="mw:site";try{const c=JSON.parse(localStorage.getItem(k)||"null");if(c&&Date.now()-c.t<6*36e5){cfg=c.d;drawSite();return}}catch(e){}
try{const s=await getDoc(doc(db,"site","config"));cfg=s.exists()?s.data():null;localStorage.setItem(k,JSON.stringify({t:Date.now(),d:cfg&&{notice:cfg.notice,noticeOn:cfg.noticeOn,slides:cfg.slides}}))}catch(e){cfg=null}drawSite()}
function drawSite(){const on=cfg&&cfg.noticeOn&&cfg.notice;$("#ticker").hidden=!on;if(on){$("#tkText").textContent=cfg.notice;$("#tkText").style.animationDuration=Math.max(14,cfg.notice.length*.4)+"s"}
const sl=((cfg&&cfg.slides)||[]).filter(x=>x.active!==false&&(x.title||x.text)),box=$("#slides");clearInterval(slT);$("#slidesWrap").hidden=!sl.length;
box.innerHTML=sl.map(x=>{const l=/^https:\/\//.test(x.link||""),c=/^#[0-9a-f]{6}$/i.test(x.color||"")?x.color:"#0f766e",t=l?`a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer"`:"div";return`<${t} class="slide" style="--c:${c}">${x.tag?`<em>${esc(x.tag)}</em>`:""}<b>${esc(x.title||"")}</b><span>${esc(x.text||"")}</span>${l?"<small>Learn more →</small>":""}</${l?"a":"div"}>`}).join("");
$("#dots").innerHTML=sl.length>1?sl.map((_,i)=>`<i class="${i?"":"on"}"></i>`).join(""):"";
box.onscroll=()=>{const n=Math.round(box.scrollLeft/box.clientWidth);[...$("#dots").children].forEach((d,i)=>d.classList.toggle("on",i===n))};
if(sl.length>1)slT=setInterval(()=>{if(document.hidden)return;const w=box.clientWidth,n=Math.round(box.scrollLeft/w);box.scrollTo({left:((n+1)%sl.length)*w,behavior:"smooth"})},5000)}
async function checkAccount(){const isSuperAdmin=auth.currentUser?.emailVerified===true&&(auth.currentUser?.email||"").toLowerCase()==="admin.moneytracker@gmail.com";$("#adminBtn").hidden=true;try{const pr=doc(db,"profiles",uid),[s,ban]=await Promise.all([getDoc(pr),getDoc(doc(db,"blockedUsers",uid))]),d=s.exists()?s.data():null;
if((d&&d.blocked)||ban.exists()){alert("Your account has been suspended. Please contact the administrator.");localStorage.removeItem("mw:chk:"+uid);localStorage.removeItem("mw:adm:"+uid);signOut(auth);return}
const em=auth.currentUser.email||"";
if(!d){await setDoc(pr,{email:em,createdAt:serverTimestamp(),lastSeen:serverTimestamp(),blocked:false,note:"",appVersion:"2.12.0"});}
else if(d.appVersion!=="2.12.0"||Date.now()-(d.lastSeen?.toMillis?.()||0)>24*3600*1000)await updateDoc(pr,{lastSeen:serverTimestamp(),email:em,appVersion:"2.12.0"})}catch(e){}
if(isSuperAdmin){try{const ad=(await getDoc(doc(db,"admins",uid))).exists();$("#adminBtn").hidden=!ad;localStorage.setItem("mw:adm:"+uid,ad?"1":"0")}catch(e){$("#adminBtn").hidden=true}}else{$("#adminBtn").hidden=true;localStorage.removeItem("mw:adm:"+uid)}}
let msgAt=0;async function loadMsgs(force){if(!force&&Date.now()-msgAt<60000)return;msgAt=Date.now();try{const s=await getDocs(query(collection(db,"messages"),where("uid","==",uid),limit(50))),l=s.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>(y.createdAt?.seconds||0)-(x.createdAt?.seconds||0));$("#myMsgs").innerHTML=l.map(m=>`<li><span>${esc(m.text)}<small>${m.createdAt?m.createdAt.toDate().toLocaleString():"sending"}${m.reply?", Admin reply: "+esc(m.reply):", awaiting reply"}</small></span></li>`).join("")||"<li>No messages yet.</li>"}catch(e){$("#myMsgs").innerHTML="<li>Messages are unavailable right now.</li>"}}
$("#msgSend").onclick=async()=>{const t=$("#msgText").value.trim(),k="mwmsg:"+uid;if(!t)return alert("Write a message first.");if(Date.now()-(+localStorage.getItem(k)||0)<30000)return alert("Please wait a moment before sending another message.");try{await addDoc(collection(db,"messages"),{uid,email:auth.currentUser.email||"",text:t.slice(0,1000),status:"new",createdAt:serverTimestamp()});localStorage.setItem(k,Date.now());$("#msgText").value="";alert("Message sent to the admin.");loadMsgs(true)}catch(e){bad(e)}};


// StockPulse read-only portfolio connector. All StockPulse network calls are GET-only after Firebase sign-in.
function stockPulseStatus(message,error=false){const el=$("#spSyncStatus");if(el)el.textContent=message;const er=$("#spError");if(er)er.textContent=error?message:"";}
function stockPulseMoney(n){return (Number(n)||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})+" BDT";}
async function stockPulseFetchTable(table,select,filter){
 const all=[];for(let offset=0;offset<10000;offset+=1000){const url=new URL(STOCKPULSE_SUPABASE_URL+"/rest/v1/"+table);url.searchParams.set("select",select);for(const [k,v] of Object.entries(filter||{}))url.searchParams.set(k,v);url.searchParams.set("limit","1000");url.searchParams.set("offset",String(offset));
  const response=await fetch(url,{method:"GET",headers:{apikey:STOCKPULSE_SUPABASE_ANON_KEY,Authorization:"Bearer "+stockPulseAccessToken,Accept:"application/json"},cache:"no-store"});const data=await response.json().catch(()=>[]);if(!response.ok)throw new Error(data.message||data.error||("StockPulse read failed: "+table));if(!Array.isArray(data))break;all.push(...data);if(data.length<1000)break;}return all;
}
async function stockPulseGetPriceMap(tickers){
 const out=new Map();if(!tickers.length)return out;
 const chunks=[];for(let i=0;i<tickers.length;i+=80)chunks.push(tickers.slice(i,i+80));
 for(const chunk of chunks){
  const inList="("+chunk.map(x=>'"'+String(x).replace(/"/g,'')+'"').join(",")+")";
  let d=await stockPulseFetchTable("dse_live_data","ticker,ltp,date",{ticker:"in."+inList,order:"date.desc",limit:"5000"});
  for(const row of d){const t=String(row.ticker||"").toUpperCase();if(t&&!out.has(t)&&Number(row.ltp)>0)out.set(t,{price:Number(row.ltp),date:row.date||null});}
  const missing=chunk.filter(t=>!out.has(t));if(missing.length){const cse=await stockPulseFetchTable("cse_market_data","code,ltp,date",{code:"in."+inList,order:"date.desc",limit:"5000"});for(const row of cse){const t=String(row.code||"").toUpperCase();if(t&&!out.has(t)&&Number(row.ltp)>0)out.set(t,{price:Number(row.ltp),date:row.date||null});}}
 }
 return out;
}
async function stockPulseGetPortfolioMeta(userId,portfolioRows=[],salesRows=[]){
 const fallback=[{id:"main",name:"Main Portfolio",type:"main"}];
 let portfolios=fallback;
 try{
  const snap=await getDoc(doc(stockDb,"portfolios_meta",userId));
  const raw=snap.exists()?snap.data()?.portfolios:null;
  if(Array.isArray(raw)&&raw.length){
   const seen=new Set();portfolios=raw.filter(p=>p&&p.id!=null&&String(p.id).trim()&&!seen.has(String(p.id))&&seen.add(String(p.id))).map(p=>({id:String(p.id),name:String(p.name||p.id),type:p.type||"sub"}));
  }
 }catch(e){console.warn("StockPulse portfolio metadata is unavailable; using portfolio IDs from read-only rows.",e?.message||e)}
 const known=new Set(portfolios.map(p=>p.id));
 for(const row of [...portfolioRows,...salesRows]){const id=String(row.portfolio_id||"main");if(!known.has(id)){portfolios.push({id,name:id==="main"?"Main Portfolio":id,type:id==="main"?"main":"sub"});known.add(id)}}
 if(!portfolios.length)portfolios=fallback;
 return {portfolios};
}
function stockPulseCalculate(portfolioRows,salesRows,priceMap,meta){
 const sold=new Map(),realizedByPortfolio=new Map();for(const x of salesRows){const t=String(x.share_name||"").trim().toUpperCase(),pid=String(x.portfolio_id||"main"),q=Math.max(0,Number(x.quantity_sold)||0),key=t+"::"+pid;if(t&&q)sold.set(key,(sold.get(key)||0)+q);realizedByPortfolio.set(pid,(realizedByPortfolio.get(pid)||0)+(Number(x.profit_or_loss)||0));}
 const lotsByTicker=new Map();for(const x of portfolioRows){const t=String(x.share_name||"").trim().toUpperCase(),q=Math.max(0,Number(x.quantity)||0),p=Math.max(0,Number(x.buy_price)||0),commission=Math.max(0,Number(x.commission)||0);if(!t||!q)continue;if(!lotsByTicker.has(t))lotsByTicker.set(t,[]);lotsByTicker.get(t).push({qty:q,price:p,costPrice:p+(commission/q),portfolioId:String(x.portfolio_id||"main"),date:x.date||x.created_at||""});}
 const stocks=[];for(const [ticker,lots] of lotsByTicker){lots.sort((a,b)=>String(a.date).localeCompare(String(b.date)));const soldRemaining=new Map();let qty=0,cost=0,buyValue=0;const byPortfolio=new Map();for(const lot of lots){const key=ticker+"::"+lot.portfolioId;if(!soldRemaining.has(key))soldRemaining.set(key,sold.get(key)||0);let remain=lot.qty,toSell=soldRemaining.get(key)||0;if(toSell>0){const used=Math.min(remain,toSell);remain-=used;toSell-=used;soldRemaining.set(key,toSell);}if(remain<=0)continue;qty+=remain;cost+=remain*lot.costPrice;buyValue+=remain*lot.price;const part=byPortfolio.get(lot.portfolioId)||{quantity:0,cost:0,buyValue:0};part.quantity+=remain;part.cost+=remain*lot.costPrice;part.buyValue+=remain*lot.price;byPortfolio.set(lot.portfolioId,part);}
  if(qty<=0)continue;const px=priceMap.get(ticker),currentPrice=px?.price||0,currentValue=qty*currentPrice;stocks.push({shareName:ticker,quantity:qty,avgBuyPrice:buyValue/qty,avgBuyPriceWithCommission:cost/qty,currentPrice,currentValue,investment:cost,unrealizedPL:currentValue-cost,priceDate:px?.date||null,priceMissing:!currentPrice,byPortfolio});
 }
 const realizedPL=salesRows.reduce((n,x)=>n+(Number(x.profit_or_loss)||0),0),currentValue=stocks.reduce((n,x)=>n+x.currentValue,0),investment=stocks.reduce((n,x)=>n+x.investment,0);
 const portfolioNames=new Map((meta?.portfolios||[]).map(p=>[String(p.id),p.name||p.id]));
 const groups=new Map((meta?.portfolios||[{id:"main",name:"Main Portfolio"}]).map(p=>[String(p.id),{id:String(p.id),name:p.name||String(p.id),investment:0,currentValue:0,quantity:0,realizedPL:realizedByPortfolio.get(String(p.id))||0,stocks:[]}]));for(const st of stocks){for(const [id,v] of st.byPortfolio){const g=groups.get(id)||{id,name:portfolioNames.get(id)||(id==="main"?"Main Portfolio":id),investment:0,currentValue:0,quantity:0,realizedPL:realizedByPortfolio.get(id)||0,stocks:[]};g.investment+=v.cost;g.currentValue+=st.currentPrice*v.quantity;g.quantity+=v.quantity;g.stocks.push({...st,quantity:v.quantity,avgBuyPrice:v.buyValue/v.quantity,avgBuyPriceWithCommission:v.cost/v.quantity,investment:v.cost,currentValue:st.currentPrice*v.quantity,unrealizedPL:st.currentPrice*v.quantity-v.cost});groups.set(id,g);}}
 return {currentValue,investment,unrealizedPL:currentValue-investment,realizedPL,stocks,portfolios:[...groups.values()],portfolioCount:Math.max(1,(meta?.portfolios||[]).length),missingPrices:stocks.filter(x=>x.priceMissing).length,calculatedAt:Date.now(),stale:false};
}
async function refreshStockPulsePortfolio(force=false){
 if(stockPulseSyncBusy)return;const user=stockAuth.currentUser;if(!user)return;stockPulseSyncBusy=true;stockPulseStatus("Syncing read-only StockPulse portfolio…");
 try{
  const idToken=await user.getIdToken(force);const authRes=await fetch(STOCKPULSE_AUTH_HOOK,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({firebase_token:idToken})});const authData=await authRes.json().catch(()=>({}));if(!authRes.ok||!authData.token)throw new Error(authData.error||"StockPulse authorization failed.");stockPulseAccessToken=authData.token;
  const uidStock=user.uid;const [portfolioRows,salesRows]=await Promise.all([stockPulseFetchTable("portfolios","*",{user_id:"eq."+uidStock,order:"created_at.asc",limit:"10000"}),stockPulseFetchTable("sales_history","*",{user_id:"eq."+uidStock,order:"created_at.asc",limit:"10000"})]);
  const meta=await stockPulseGetPortfolioMeta(uidStock,portfolioRows,salesRows);const tickers=[...new Set(portfolioRows.map(x=>String(x.share_name||"").trim().toUpperCase()).filter(Boolean))];const priceMap=await stockPulseGetPriceMap(tickers);const next=stockPulseCalculate(portfolioRows,salesRows,priceMap,meta);
  stockPulseSnapshot=next;stockPulseLastSync=Date.now();try{localStorage.setItem("mw:sp-snapshot:"+uid,JSON.stringify(next));localStorage.setItem("mw:sp-link:"+uid,JSON.stringify({email:user.email||"",uid:user.uid}));}catch(e){}
  draw();stockPulseStatus("Last synced: "+new Date(stockPulseLastSync).toLocaleString()+(next.missingPrices?" · "+next.missingPrices+" share price unavailable":" · All share prices available"));
 }catch(e){if(stockPulseSnapshot){stockPulseSnapshot.stale=true;draw();stockPulseStatus("Sync failed. Showing last successful snapshot. "+(e.message||""),true);}else stockPulseStatus(e.message||"StockPulse sync failed.",true);}
 finally{stockPulseSyncBusy=false;drawStockPulsePanel();}
}
function drawStockPulsePanel(){const form=$("#spConnectForm"),controls=$("#spLinkedControls"),badge=$("#spLinkBadge");if(!form||!controls)return;const linked=!!stockAuth.currentUser;form.hidden=linked;controls.hidden=!linked; if(badge)badge.textContent=linked?"Connected · Read-only":"Not linked";if(linked){$("#spCurrentValue").textContent=stockPulseSnapshot?stockPulseMoney(stockPulseSnapshot.currentValue):"Not synced";if(cur!=="BDT")stockPulseStatus("StockPulse values are in BDT. Change Money Tracker currency to BDT before including them in Net Worth.",true);else if(stockPulseSnapshot?.missingPrices)stockPulseStatus("Some share prices are unavailable. Portfolio value is incomplete and is not added to Net Worth until all prices are available.",true);const detail=$("#spPortfolioDetails");if(detail&&stockPulseSnapshot){detail.innerHTML=`<div class="stockpulse-metrics"><div><small>Total investment</small><b>${stockPulseMoney(stockPulseSnapshot.investment)}</b></div><div><small>Unrealized P/L</small><b>${stockPulseMoney(stockPulseSnapshot.unrealizedPL)}</b></div><div><small>Realized P/L</small><b>${stockPulseMoney(stockPulseSnapshot.realizedPL)}</b></div></div><h4>Portfolios</h4><ul>${stockPulseSnapshot.portfolios.map(p=>`<li><span><b>${esc(p.name)}</b><small>${p.quantity.toLocaleString()} shares · Investment ${stockPulseMoney(p.investment)} · Realized P/L ${stockPulseMoney(p.realizedPL)}</small></span><strong>${stockPulseMoney(p.currentValue)}</strong></li>`).join("")}</ul><h4>Share details</h4><ul>${stockPulseSnapshot.stocks.map(x=>`<li><span><b>${esc(x.shareName)}</b><small>Qty ${x.quantity.toLocaleString()} · Avg buy ${stockPulseMoney(x.avgBuyPrice)} · Market ${x.currentPrice?stockPulseMoney(x.currentPrice):"Unavailable"}<br>Investment ${stockPulseMoney(x.investment)} · Unrealized P/L ${stockPulseMoney(x.unrealizedPL)}</small></span><strong>${stockPulseMoney(x.currentValue)}</strong></li>`).join("")}</ul><p class="hint">Realized P/L from sales history: ${stockPulseMoney(stockPulseSnapshot.realizedPL)}. ${stockPulseSnapshot.missingPrices?"Some share prices are unavailable; displayed portfolio value is incomplete.":"All held shares have a market price."}</p>`;}}}
$("#spConnect")?.addEventListener("click",async()=>{if(!isOnline())return stockPulseStatus(lang==="bn"?"StockPulse সংযোগের জন্য ইন্টারনেট প্রয়োজন।":"StockPulse connection requires internet.",true);const email=$("#spEmail").value.trim(),password=$("#spPassword").value;if(!email||!password)return stockPulseStatus(lang==="bn"?"StockPulse ইমেইল ও পাসওয়ার্ড দিন।":"Enter your StockPulse email and password.",true);$("#spConnect").disabled=true;try{await si(stockAuth,email,password);try{localStorage.setItem("mw:sp-link:"+uid,JSON.stringify({email:stockAuth.currentUser.email||"",uid:stockAuth.currentUser.uid}));}catch(e){}$("#spPassword").value="";await refreshStockPulsePortfolio(true);if(stockPulseRefreshTimer)clearInterval(stockPulseRefreshTimer);stockPulseRefreshTimer=setInterval(()=>{if(!document.hidden&&uid)refreshStockPulsePortfolio(false);},5*60*1000);}catch(e){stockPulseStatus(e.message||"Could not connect StockPulse.",true);}finally{$("#spConnect").disabled=false;drawStockPulsePanel();}});
$("#spRefresh")?.addEventListener("click",()=>{if(!isOnline())return stockPulseStatus(lang==="bn"?"রিফ্রেশের জন্য ইন্টারনেট প্রয়োজন।":"Refresh requires internet.",true);refreshStockPulsePortfolio(true);});
$("#spDisconnect")?.addEventListener("click",async()=>{if(!confirm("Disconnect StockPulse from this Money Tracker account?"))return;await signOut(stockAuth);stockPulseAccessToken=null;stockPulseSnapshot=null;stockPulseLastSync=0;try{localStorage.removeItem("mw:sp-snapshot:"+uid);localStorage.removeItem("mw:sp-link:"+uid);}catch(e){}draw();stockPulseStatus("StockPulse disconnected.");drawStockPulsePanel();});
stockAuth.onAuthStateChanged(async user=>{if(user&&uid){try{const link=JSON.parse(localStorage.getItem("mw:sp-link:"+uid)||"null");if(!link||link.uid!==user.uid){drawStockPulsePanel();return;}const cached=JSON.parse(localStorage.getItem("mw:sp-snapshot:"+uid)||"null");if(cached){stockPulseSnapshot=cached;stockPulseSnapshot.stale=true;draw();}await refreshStockPulsePortfolio(false);if(stockPulseRefreshTimer)clearInterval(stockPulseRefreshTimer);stockPulseRefreshTimer=setInterval(()=>{if(!document.hidden&&uid)refreshStockPulsePortfolio(false);},5*60*1000);}catch(e){stockPulseStatus(e.message||"Unable to restore StockPulse connection.",true);}}else if(!user){if(stockPulseRefreshTimer)clearInterval(stockPulseRefreshTimer);stockPulseSnapshot=null;stockPulseAccessToken=null;draw();}drawStockPulsePanel();});

// Read-only details opened from the four home dashboard summary cards.
function openSummaryDetails(kind) {
  const dialog = $("#summaryDialog");
  const content = $("#summaryContent");
  if (!dialog || !content) return;

  const month = monthKey();
  const money = value => fmt(Math.abs(Number(value) || 0)) + " " + cur;
  const titles = { asset: "Assets", debt: "Debts", income: "Income this month", spent: "Spent this month" };
  let total = 0;
  let rows = "";
  let description = "";

  if (kind === "asset" || kind === "debt") {
    const accounts = D.accounts
      .filter(a => kind === "asset" ? Number(a.balance) > 0 : Number(a.balance) < 0)
      .sort((a, b) => Math.abs(Number(b.balance) || 0) - Math.abs(Number(a.balance) || 0));
    total = accounts.reduce((sum, a) => sum + (kind === "asset" ? Number(a.balance) : Math.abs(Number(a.balance))), 0);
    const accountRows=accounts.map(a=>{const institution=D.institutions.find(i=>i.id===a.instId);const label=(institution?institution.name+" / ":"")+(a.name||"Account");return `<li class="summary-detail-row"><span><b>${esc(label)}</b><small>${esc(a.type||"Account")}</small></span><strong>${money(a.balance)}</strong></li>`;}).join("");
    rows=accountRows;
    if(kind==="asset"&&cur==="BDT"&&stockPulseSnapshot?.currentValue>0&&stockPulseSnapshot.missingPrices===0){
      total+=cents(stockPulseSnapshot.currentValue);
      const spRows=(stockPulseSnapshot.stocks||[]).map(st=>`<li class="summary-detail-row"><span><b>${esc(st.shareName)}</b><small>StockPulse · ${Number(st.quantity).toLocaleString()} shares × ${money(cents(st.currentPrice))}</small></span><strong>${money(cents(st.currentValue))}</strong></li>`).join("");
      rows=`<li class="summary-detail-row stockpulse-summary"><span><b>StockPulse Portfolio</b><small>${esc(stockPulseSnapshot.portfolioCount||1)} portfolios · Read-only · ${stockPulseSnapshot.stale?"Last successful snapshot":"Synced"}</small></span><strong>${money(cents(stockPulseSnapshot.currentValue))}</strong></li>`+spRows+accountRows;
    }
    description = kind === "asset"
      ? "Accounts with a positive balance."
      : "Accounts with a negative balance; debt values are displayed as positive amounts.";
  } else if (kind === "income" || kind === "spent") {
    const wantedType = kind === "income" ? "income" : "expense";
    const records = D.records
      .filter(r => r.type === wantedType && day(r).slice(0, 7) === month)
      .sort((a, b) => day(b).localeCompare(day(a)));
    total = records.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    rows = records.map(r => {
      const account = r.accountId ? nameOf(r.accountId) : "";
      const note = r.note ? " · " + esc(r.note) : "";
      const category = r.category || (kind === "income" ? "Income" : "Expense");
      return `<li class="summary-detail-row"><span><b>${esc(category)}</b><small>${esc(day(r))}${account ? " · " + esc(account) : ""}${note}</small></span><strong class="${kind === "income" ? "income" : "expense"}">${money(r.amount)}</strong></li>`;
    }).join("");
    description = `Transactions recorded during ${month}.`;
  } else {
    return;
  }

  $("#summaryTitle").textContent = titles[kind];
  content.innerHTML = `<div class="summary-total"><small>Total ${kind === "spent" ? "spent" : kind === "income" ? "income" : titles[kind].toLowerCase()}</small><strong>${money(total)}</strong></div><p class="summary-helper">${esc(description)}</p><ul class="summary-detail-list">${rows || '<li class="summary-empty">No details to show yet.</li>'}</ul>`;
  if (!dialog.open) dialog.showModal();
}

document.addEventListener("click", event => {
  const card = event.target.closest("[data-summary]");
  if (card) openSummaryDetails(card.dataset.summary);
  if (event.target.closest("[data-summary-close]")) $("#summaryDialog")?.close();
  const dialog = $("#summaryDialog");
  if (dialog && event.target === dialog) dialog.close();
});


// Zakat Management v2.7.0 — user-owned inputs are stored separately from existing finance records.
const ZAKAT_GOLD_NISAB_GRAMS=87.48,ZAKAT_SILVER_NISAB_GRAMS=612.36;
const zMoney=n=>fmt(Math.round(Number(n)||0))+" "+cur;
const zNum=id=>Math.max(0,Number($("#"+id)?.value)||0);
const zSettings=()=>D.zakatSettings.find(x=>x.id==="default")||{};
function zMetalValue(a,s){
 const price=s[a.type==="gold"?"goldPriceCents":"silverPriceCents"]||0;
 const purity=a.type==="gold"?(Number(a.purity)||24)/24:(Number(a.purity)||99.9)/100;
 return Math.round((Number(a.grams)||0)*price*purity);
}
function zCalc(){
 const s=zSettings();
 const accountTotal=D.accounts.reduce((v,a)=>v+Math.max(0,Number(a.balance)||0),0);
 const accountDebtTotal=D.accounts.reduce((v,a)=>v+Math.max(0,-(Number(a.balance)||0)),0);
 const accountDebtDeduction=D.accounts.reduce((v,a)=>{
   const outstanding=Math.max(0,-(Number(a.balance)||0));if(!outstanding)return v;
   const term=a.liabilityTerm||"short"; // Legacy accounts default to fully due until the user classifies them.
   const deduction=term==="long"?Math.min(outstanding,Math.max(0,Number(a.monthlyPaymentCents)||0)*12):outstanding;
   return v+deduction;
 },0);
 const lent=D.debts.filter(d=>d.dir==="lent").reduce((v,d)=>v+Math.max(0,(Number(d.amount)||0)-(Number(d.paid)||0)),0);
 const borrowedTotal=D.debts.filter(d=>d.dir==="borrowed").reduce((v,d)=>v+Math.max(0,(Number(d.amount)||0)-(Number(d.paid)||0)),0);
 const borrowedDeduction=D.debts.filter(d=>d.dir==="borrowed").reduce((v,d)=>{
   const outstanding=Math.max(0,(Number(d.amount)||0)-(Number(d.paid)||0));
   const term=d.repaymentTerm||"short";
   return v+(term==="long"?Math.min(outstanding,Math.max(0,Number(d.monthlyPaymentCents)||0)*12):outstanding);
 },0);
 let extra=0;
 D.zakatAssets.forEach(a=>{
   if(a.type==="gold"||a.type==="silver")extra+=zMetalValue(a,s);
   else if(a.type==="receivable"&&a.status==="uncertain"){}
   else extra+=Math.max(0,Number(a.valueCents)||0);
 });
 const assets=accountTotal+lent+extra;
 const manual=Math.max(0,Number(s.manualLiabilitiesCents)||0);
 const liabilities=accountDebtDeduction+borrowedDeduction+manual;
 const net=Math.max(0,assets-liabilities);
 const goldNisab=Math.round(ZAKAT_GOLD_NISAB_GRAMS*(Number(s.goldPriceCents)||0));
 const silverNisab=Math.round(ZAKAT_SILVER_NISAB_GRAMS*(Number(s.silverPriceCents)||0));
 const selected=s.nisab==="gold"?goldNisab:silverNisab;
 const eligible=selected>0&&net>=selected;
 const dueDate=s.dueDate||"";
 const due=!!dueDate&&dueDate<=localDate();
 const payable=eligible&&due?Math.round(net*0.025):0;
 return {accountTotal,accountDebtTotal,accountDebtDeduction,lent,borrowedTotal,borrowedDeduction,extra,assets,manual,liabilities,net,goldNisab,silverNisab,selected,eligible,dueDate,due,payable};
}
function drawZakat(){
 const s=zSettings(),c=zCalc();
 if(!$("#zNisab"))return;
 if(document.activeElement!==$("#zNisab"))$("#zNisab").value=s.nisab||"silver";
 if(document.activeElement!==$("#zGoldPrice"))$("#zGoldPrice").value=s.goldPriceCents?String(s.goldPriceCents/100):"";
 if(document.activeElement!==$("#zSilverPrice"))$("#zSilverPrice").value=s.silverPriceCents?String(s.silverPriceCents/100):"";
 if(document.activeElement!==$("#zDueDate"))$("#zDueDate").value=s.dueDate||"";
 if(document.activeElement!==$("#zLiabilities"))$("#zLiabilities").value=s.manualLiabilitiesCents?String(s.manualLiabilitiesCents/100):"";
 document.querySelectorAll(".zCurrency").forEach(e=>e.textContent=cur);
 $("#zAccountTotal").textContent=zMoney(c.accountTotal);
 $("#zLentTotal").textContent=zMoney(c.lent);
 $("#zAccountDebtTotal").textContent=zMoney(c.accountDebtTotal);
 $("#zAccountDebtDeduction").textContent=zMoney(c.accountDebtDeduction);
 $("#zBorrowedTotal").textContent=zMoney(c.borrowedTotal);
 $("#zBorrowedDeduction").textContent=zMoney(c.borrowedDeduction);
 $("#zAssetsTotal").textContent=zMoney(c.assets);
 $("#zDebtsTotal").textContent=zMoney(c.liabilities);
 $("#zNetTotal").textContent=zMoney(c.net);
 $("#zGoldNisab").textContent=c.goldNisab?zMoney(c.goldNisab):"Enter gold price";
 $("#zSilverNisab").textContent=c.silverNisab?zMoney(c.silverNisab):"Enter silver price";
 $("#zNisabTotal").textContent=c.selected?zMoney(c.selected):"Enter metal prices";
 $("#zPayable").textContent=c.payable?zMoney(c.payable):c.eligible?"Due date not reached":zMoney(0);
 $("#zEligibility").textContent=!s.goldPriceCents||!s.silverPriceCents
   ?"Enter current gold and silver prices per gram."
   :!s.dueDate?"Set your Zakat due date to check the Hawl."
   :!c.eligible?"Net wealth is below the selected Nisab."
   :!c.due?"Nisab reached. Zakat due date is "+s.dueDate+"."
   :"Nisab and due-date conditions are met. Estimated Zakat is 2.5% of net zakatable wealth.";
 $("#zEligibility").classList.toggle("success",c.eligible&&c.due);
 $("#zAssetList").innerHTML=D.zakatAssets.slice().sort((a,b)=>(a.name||"").localeCompare(b.name||"")).map(a=>{
   const value=(a.type==="gold"||a.type==="silver")?zMetalValue(a,s):Math.max(0,Number(a.valueCents)||0);
   const typeLabel={gold:"Gold",silver:"Silver",trade_property:"Property for resale",inventory:"Business inventory",investment:"Investment",receivable:"Receivable"}[a.type]||"Asset";
   const pending=a.type==="receivable"&&a.status==="uncertain";
   return `<li><span><b>${esc(a.name||typeLabel)}</b><small>${typeLabel}${a.grams?" · "+a.grams+" g":""}${pending?" · excluded pending review":""}</small></span><b>${pending?"Review":zMoney(value)}</b><button class="alt" data-zdel="${a.id}" aria-label="Delete asset">×</button></li>`;
 }).join("")||"<li>No additional assets entered.</li>";
 $("#zHistoryList").innerHTML=D.zakatHistory.slice().sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0)).slice(0,12).map(h=>`<li><span><b>${esc(h.dueDate||"Date not set")}</b><small>${esc(h.nisab||"silver")} Nisab · Net ${zMoney(h.net||0)}</small></span><b>${zMoney(h.payable||0)}</b></li>`).join("")||"<li>No saved calculations yet.</li>";
}
function zRefreshAssetFields(){
 const type=$("#zAssetType").value,metal=type==="gold"||type==="silver";
 document.querySelectorAll(".z-metal-field").forEach(e=>e.hidden=!metal);
 document.querySelectorAll(".z-value-field").forEach(e=>e.hidden=metal);
 document.querySelectorAll(".z-receivable-field").forEach(e=>e.hidden=type!=="receivable");
 $("#zAssetPurity").innerHTML=type==="gold"?'<option value="24">24K</option><option value="22">22K</option><option value="21">21K</option><option value="18">18K</option>':'<option value="99.9">99.9%</option><option value="92.5">92.5%</option><option value="80">80%</option>';
}
$("#zAssetType").addEventListener("change",zRefreshAssetFields);
$("#zSaveSettings").onclick=async()=>{
 const gold=zNum("zGoldPrice"),silver=zNum("zSilverPrice");
 if(!gold||!silver)return alert("Enter both current gold and silver prices per gram.");
 const data={nisab:$("#zNisab").value==="gold"?"gold":"silver",goldPriceCents:cents(gold),silverPriceCents:cents(silver),dueDate:$("#zDueDate").value||"",manualLiabilitiesCents:cents(zNum("zLiabilities")),updatedAt:serverTimestamp()};
 try{await setDoc(doc(db,"users",uid,"zakatSettings","default"),data,{merge:true});$("#zSettingsStatus").textContent="Zakat settings saved.";drawZakat();}
 catch(e){bad(e);}
};
$("#zAddAsset").onclick=async()=>{
 const type=$("#zAssetType").value,name=$("#zAssetName").value.trim()||({gold:"Gold",silver:"Silver",trade_property:"Property for resale",inventory:"Business inventory",investment:"Investment",receivable:"Receivable"}[type]);
 const item={type,name,createdAt:serverTimestamp()};
 if(type==="gold"||type==="silver"){
   const grams=zNum("zAssetGrams"),purity=Number($("#zAssetPurity").value)||24;
   if(!grams)return alert("Enter the weight in grams.");
   Object.assign(item,{grams,purity});
 }else{
   const value=cents(zNum("zAssetValue"));
   if(!value)return alert("Enter the current value.");
   item.valueCents=value;
   if(type==="receivable")item.status=$("#zReceivableStatus").value;
 }
 try{await addDoc(ucol("zakatAssets"),item);$("#zAssetName").value=$("#zAssetValue").value=$("#zAssetGrams").value="";drawZakat();}
 catch(e){bad(e);}
};
$("#zSaveHistory").onclick=async()=>{
 const c=zCalc(),s=zSettings();
 if(!s.goldPriceCents||!s.silverPriceCents||!s.dueDate)return alert("Save both metal prices and your Zakat due date first.");
 const snap={method:"hanafi",nisab:s.nisab||"silver",goldPriceCents:s.goldPriceCents,silverPriceCents:s.silverPriceCents,dueDate:s.dueDate,assets:c.assets,accountDebtTotal:c.accountDebtTotal,accountDebtDeduction:c.accountDebtDeduction,borrowedTotal:c.borrowedTotal,borrowedDeduction:c.borrowedDeduction,manualLiabilities:c.manual,liabilities:c.liabilities,net:c.net,nisabAmount:c.selected,payable:c.payable,createdAt:serverTimestamp()};
 try{await addDoc(ucol("zakatHistory"),snap);alert("Zakat calculation saved.");}
 catch(e){bad(e);}
};
document.addEventListener("click",async e=>{
 const del=e.target.closest("[data-zdel]");
 if(del&&confirm("Delete this Zakat asset entry?")){try{await deleteDoc(doc(db,"users",uid,"zakatAssets",del.dataset.zdel));}catch(err){bad(err);}}
});
zRefreshAssetFields();
