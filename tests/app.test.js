// Test delle funzioni dell'app, prese direttamente da index.html. Esegui: node --test tests/app.test.js
const test=require("node:test"),assert=require("node:assert"),fs=require("node:fs"),path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8").replace(/\r/g,"");
function prendi(nome){
  const m=src.match(new RegExp("^(?:async )?function "+nome+"\\(.*?(?:\\}$|\\n[\\s\\S]*?^\\}$)","m"));
  assert.ok(m,"funzione non trovata: "+nome);return m[0];
}
const nomi=["esc","num","d","fmtD","loadFilt","defFilt","dataOf","giorniFa","etaText","dataLine","isNew","filtered","ranked","loadAnnunci"];
const crea=new Function("S","sb","localStorage",
  "const DAY=864e5,FEB1=Date.UTC(2027,1,1);const isActive=()=>true,inMode=()=>true,fasciaOf=()=>'In target',priceOf=a=>a.prezzo,km=()=>1,quartiere=()=>null,score=()=>({total:1});\n"+
  nomi.map(prendi).join("\n")+"\nreturn {"+nomi.join(",")+"};");
const fa=g=>{const n=new Date();return new Date(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()-g)).toISOString().slice(0,10);};
const app=(S={},sb=null,salvato=null)=>crea(S,sb,{getItem:()=>salvato});

test("carica tutti gli annunci anche oltre 1000",async()=>{
  for(const n of [0,999,1000,1001,2398]){
    const db=Array.from({length:n},(_,i)=>({id:i}));
    const q={select:()=>q,order:()=>q,range:async(a,b)=>({data:db.slice(a,Math.min(b+1,a+1000))})};
    assert.deepEqual(await app({},{from:()=>q}).loadAnnunci(),db);
  }
});
test("se il database dà errore non mostra una lista parziale",async()=>{
  const q={select:()=>q,order:()=>q,range:async()=>({error:new Error("ko")})};
  await assert.rejects(app({},{from:()=>q}).loadAnnunci());
});
test("la data di pubblicazione vince su quella di ritrovamento",()=>{
  const a=app();
  assert.equal(a.isNew({pubblicato:fa(400),scoperto:fa(0)}),false);
  assert.equal(a.isNew({scoperto:fa(2)}),true);
  assert.equal(a.isNew({scoperto:fa(3)}),false);
  assert.match(a.dataLine({pubblicato:fa(1),scoperto:fa(0)}),/Pubblicato il .*ieri/);
  assert.match(a.dataLine({scoperto:fa(0)}),/Trovato il .*oggi.*non indicata/);
  assert.match(a.dataLine({}),/sconosciuta/);
});
test("testo dell'età",()=>{
  const e=app().etaText;
  assert.deepEqual([0,1,2,59,60,729,730].map(e),["oggi","ieri","2 giorni fa","59 giorni fa","2 mesi fa","24 mesi fa","2 anni fa"]);
});
test("filtro per data e ordinamento",()=>{
  const ann=[30,0,8,7,2].map(g=>({_id:g,pubblicato:fa(g),prezzo:500})).concat({_id:"senza",prezzo:500});
  const S={ann};const a=app(S);
  const con=g=>{S.filt={...a.defFilt(),giorni:g,sort:"recenti"};return a.ranked(a.filtered()).map(x=>x.a._id);};
  assert.deepEqual(con(2),[0,2]);assert.deepEqual(con(7),[0,2,7]);assert.deepEqual(con(30),[0,2,7,8,30]);
  assert.deepEqual(con(0),[0,2,7,8,30,"senza"]);
});
test("il vecchio filtro 'solo nuovi' salvato sul telefono viene convertito",()=>{
  const f=app({},null,'{"nuovi":true,"max":900}').loadFilt();
  assert.equal(f.giorni,2);assert.equal(f.max,900);assert.ok(!("nuovi" in f));
  assert.equal(app().loadFilt().giorni,0);
});
