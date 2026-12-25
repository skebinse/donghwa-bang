// 동화 녹음 만들기: node voice/build.mjs <id ...|all> [--plan 배역만 확인] ["--retake=문장|문장" 다시 녹음]
// Google Cloud Text-to-Speech(Chirp3 HD)로 해설과 대사를 배역별 목소리로 만들어
// audio/<id>/NN.mp3 (장마다 하나, 마지막은 '이야기가 주는 마음')와 audio/<id>/timing.json(문장별 시작·끝 시각)을 씀.
// 같은 문장은 voice/.cache 에 보관해 다시 돈을 쓰지 않음.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {execFileSync,spawn} from 'node:child_process';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
globalThis.window={};eval(fs.readFileSync(path.join(root,'stories.js'),'utf8'));const S=window.STORIES;
// 화면과 똑같이 문장을 나누도록 index.html 의 splitS 를 그대로 씀
const line=fs.readFileSync(path.join(root,'index.html'),'utf8').split('\n').find(l=>l.startsWith('const splitS'));
const splitS=new Function(line+';return splitS')();
const cast=JSON.parse(fs.readFileSync(path.join(root,'voice/cast.json'),'utf8'));
const RATE=24000,cacheDir=path.join(root,'voice/.cache');fs.mkdirSync(cacheDir,{recursive:true});
const sil=ms=>Buffer.alloc(Math.round(RATE*ms/1000)*2);
// 동시에 8개까지만 요청하고, 같은 문장은 한 번만 만듦
const retake=new Set((process.argv.find(a=>a.startsWith('--retake='))||'').slice(9).split('|').filter(Boolean));
const stats=[];let busy=0;const waitQ=[],jobs=new Map();
const slot=async f=>{if(busy>=8)await new Promise(r=>waitQ.push(r));else busy++;try{return await f()}finally{const n=waitQ.shift();if(n)n();else busy--}};
function tts(text,role){
  const r=cast.roles[role];if(!r)throw new Error('배역 없음: '+role);
  const key=crypto.createHash('sha1').update(JSON.stringify([text,r.voice,r.rate||1,r.shift||0])).digest('hex');
  if(!jobs.has(key))jobs.set(key,make(text,r,key));
  return jobs.get(key);
}
async function make(text,r,key){
  const f=path.join(cacheDir,key+'.pcm'),redo=retake.has(text);if(!redo&&fs.existsSync(f))return fs.readFileSync(f);
  // --retake: 다섯 번 만들어 말소리 길이가 가운데인 것을 고름(잘리거나 늘어진 것을 피함)
  const got=await Promise.all(Array.from({length:redo?5:1},(_,i)=>take(text,r,key+'-'+i)));
  got.sort((a,b)=>tight(a).length-tight(b).length);const pcm=got[got.length>>1];
  if(redo)console.log('다시 녹음',text,got.map(x=>(tight(x).length/2/RATE).toFixed(2)).join(' '));
  fs.writeFileSync(f,pcm);return pcm;
}
async function take(text,r,key){
  const j=await slot(async()=>{
    let last;
    for(let a=0;a<8;a++){
      try{
        const res=await fetch('https://texttospeech.googleapis.com/v1/text:synthesize',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({input:{text},voice:{languageCode:'ko-KR',name:'ko-KR-Chirp3-HD-'+r.voice},audioConfig:{audioEncoding:'LINEAR16',sampleRateHertz:RATE,speakingRate:r.rate||1}})});
        const b=await res.json();if(b.audioContent)return b;
        last=JSON.stringify(b);if(res.status!==429&&res.status<500)break;
      }catch(e){last=String(e)}
      await new Promise(z=>setTimeout(z,Math.min(20000,1500*2**a)));
    }
    throw new Error(text+' → '+last);
  });
  // -50dB 아래 앞뒤 무음만 정리(문장 안의 쉼은 그대로), 필요하면 음높이 이동
  const trim='silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05';
  const flt=[trim,'areverse',trim,'areverse'];
  if(r.shift){const k=Math.pow(2,r.shift/12);flt.unshift(`asetrate=${Math.round(RATE*k)},aresample=${RATE},atempo=${(1/k).toFixed(4)}`)}
  const tmp=path.join(cacheDir,key+'.wav');fs.writeFileSync(tmp,Buffer.from(j.audioContent,'base64'));
  const pcm=execFileSync('ffmpeg',['-v','error','-i',tmp,'-af',flt.join(','),'-ac','1','-ar',String(RATE),'-f','s16le','-'],{maxBuffer:1<<28});
  fs.unlinkSync(tmp);return pcm;
}
// 말소리 앞뒤의 숨소리·빈 구간을 다듬음(약 -42dB 기준, 앞 60ms·뒤 140ms는 남김)
function tight(p){
  const W=960,n=Math.floor(p.length/W);let a=-1,b=-1; // 20ms 단위
  for(let i=0;i<n;i++){let e=0;for(let m=0;m<W;m+=2)e+=p.readInt16LE(i*W+m)**2;if(Math.sqrt(e/(W/2))>260){if(a<0)a=i;b=i}}
  return a<0?p:p.subarray(Math.max(0,a-3)*W,Math.min(n,b+8)*W);
}
// 장 → 문장 → 조각{배역,글}. 대사 하나가 여러 문장이어도 따옴표가 닫힐 때까지 같은 사람이 말함
function plan(id){
  const s=S.find(x=>x.id===id),c=cast.stories[id];if(!s||!c)throw new Error('이야기나 배역표가 없음: '+id);
  let q=0,who=null;
  const pages=[...s.p.map(p=>p[1]),s.lesson].map((t,i)=>{
    const sents=splitS(t).map(sent=>{
      const segs=[];
      sent.split('"').forEach((x,k)=>{
        if(k){if(who)who=null;else{who=c.lines[q++];if(!who||!c.cast[who])throw new Error(`${id} ${i+1}장: ${q}번째 대사의 배역이 없음 (${who})`)}}
        if(/[가-힣A-Za-z0-9]/.test(x))segs.push({who:who||'해설',role:who?c.cast[who]:'narrator',text:x.trim()});
      });
      return segs;
    });
    if(who)throw new Error(`${id} ${i+1}장: 따옴표가 닫히지 않음`);
    return sents;
  });
  if(q!==c.lines.length)throw new Error(`${id}: 대사 ${q}개인데 lines는 ${c.lines.length}개`);
  return pages;
}
async function build(id){
  const pages=await Promise.all(plan(id).map(ss=>Promise.all(ss.map(segs=>Promise.all(segs.map(async g=>({...g,pcm:tight(await tts(g.text,g.role))})))))));
  const out=path.join(root,'audio',id);fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
  const timing={v:1,pages:[]},enc=[];
  pages.forEach((sents,i)=>{
    const parts=[sil(300)];let t=.3;const marks=[];
    for(const segs of sents){
      const st=t;
      segs.forEach((g,k)=>{
        parts.push(g.pcm);const d=g.pcm.length/2/RATE;t+=d;if(k<segs.length-1){parts.push(sil(180));t+=.18}
        const cps=g.text.replace(/[^가-힣A-Za-z0-9]/g,'').length/d;
        stats.push({id,page:i+1,who:g.who,role:g.role,text:g.text,d,cps,n:cps*d});
      });
      marks.push([+st.toFixed(2),+t.toFixed(2)]);parts.push(sil(420));t+=.42;
    }
    const f=String(i+1).padStart(2,'0')+'.mp3';
    enc.push(slot(()=>new Promise((ok,no)=>{
      const c=spawn('ffmpeg',['-v','error','-f','s16le','-ar',String(RATE),'-ac','1','-i','-','-af','loudnorm=I=-18:TP=-2','-ar',String(RATE),'-b:a','48k','-y',path.join(out,f)],{stdio:['pipe','inherit','inherit']});
      c.on('error',no);c.on('close',x=>x?no(new Error('ffmpeg '+f)):ok());c.stdin.end(Buffer.concat(parts));
    })));
    timing.pages.push({f,d:+t.toFixed(2),s:marks});
  });
  await Promise.all(enc);
  fs.writeFileSync(path.join(out,'timing.json'),JSON.stringify(timing));
  console.log(`${id} ${pages.length}장 ${timing.pages.reduce((a,p)=>a+p.d,0).toFixed(0)}초`);
}
const args=process.argv.slice(2),show=args.includes('--plan');
const ids=args.includes('all')?S.map(s=>s.id):args.filter(a=>!a.startsWith('--'));
if(show){ // 녹음하지 않고 누가 무엇을 말하는지만 보기
  for(const id of ids)plan(id).forEach((ss,i)=>ss.flat().forEach(g=>g.who!=='해설'&&console.log(id,i+1,`[${g.who}]`,g.text)));
  process.exit();
}
await Promise.all(ids.map(build));
// 같은 배역의 보통 속도보다 너무 빠르면(잘림) 또는 느리면(늘어짐) 알려 줌
const med=a=>a.sort((x,y)=>x-y)[a.length>>1],norm={};
for(const r of Object.keys(cast.roles))norm[r]=med(stats.filter(x=>x.role===r&&x.n>=8).map(x=>x.cps))||5;
for(const x of stats){const k=x.cps/norm[x.role];if(x.n>=5?(k>1.35||k<.6):(x.d<.25||k<.25))console.log(`확인 필요 ${x.id} ${x.page}장 [${x.who}] ${x.d.toFixed(2)}초, 보통의 ${k.toFixed(2)}배 속도: ${x.text}`)}
// 녹음이 있는 이야기 목록
const have=fs.readdirSync(path.join(root,'audio')).filter(d=>fs.existsSync(path.join(root,'audio',d,'timing.json'))).sort();
fs.writeFileSync(path.join(root,'audio/index.json'),JSON.stringify(have));
console.log('녹음 있는 이야기:',have.join(', '));
