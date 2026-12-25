// 동화 녹음 만들기: node voice/build.mjs heungbu [다른 id ...]
// Google Cloud Text-to-Speech(Chirp3 HD)로 해설과 대사를 배역별 목소리로 만들어
// audio/<id>/NN.mp3 (장마다 하나, 마지막은 '이야기가 주는 마음')와 audio/<id>/timing.json(문장별 시작·끝 시각)을 씀.
// 같은 문장은 voice/.cache 에 보관해 다시 돈을 쓰지 않음.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {execFileSync} from 'node:child_process';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
globalThis.window={};eval(fs.readFileSync(path.join(root,'stories.js'),'utf8'));const S=window.STORIES;
// 화면과 똑같이 문장을 나누도록 index.html 의 splitS 를 그대로 씀
const line=fs.readFileSync(path.join(root,'index.html'),'utf8').split('\n').find(l=>l.startsWith('const splitS'));
const splitS=new Function(line+';return splitS')();
const cast=JSON.parse(fs.readFileSync(path.join(root,'voice/cast.json'),'utf8'));
const RATE=24000,cacheDir=path.join(root,'voice/.cache');fs.mkdirSync(cacheDir,{recursive:true});
const sil=ms=>Buffer.alloc(Math.round(RATE*ms/1000)*2);
async function tts(text,role){
  const r=cast.roles[role];if(!r)throw new Error('배역 없음: '+role);
  const key=crypto.createHash('sha1').update(JSON.stringify([text,r.voice,r.rate||1,r.shift||0])).digest('hex');
  const f=path.join(cacheDir,key+'.pcm');if(fs.existsSync(f))return fs.readFileSync(f);
  let res;
  for(let a=0;a<4;a++){
    res=await fetch('https://texttospeech.googleapis.com/v1/text:synthesize',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({input:{text},voice:{languageCode:'ko-KR',name:'ko-KR-Chirp3-HD-'+r.voice},audioConfig:{audioEncoding:'LINEAR16',sampleRateHertz:RATE,speakingRate:r.rate||1}})});
    if(res.ok)break;await new Promise(z=>setTimeout(z,2000*(a+1)));
  }
  const j=await res.json();if(!j.audioContent)throw new Error(JSON.stringify(j));
  const wav=Buffer.from(j.audioContent,'base64');
  // WAV → 원시 PCM(필요하면 음높이 이동), 앞뒤 무음 정리
  const trim='silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05';
  const flt=[trim,'areverse',trim,'areverse']; // 앞뒤 무음만 정리(문장 안의 쉼은 그대로)
  if(r.shift){const k=Math.pow(2,r.shift/12);flt.unshift(`asetrate=${RATE*k},aresample=${RATE},atempo=${(1/k).toFixed(4)}`)}
  const tmp=path.join(cacheDir,key+'.wav');fs.writeFileSync(tmp,wav);
  const pcm=execFileSync('ffmpeg',['-v','error','-i',tmp,'-af',flt.join(','),'-ac','1','-ar',String(RATE),'-f','s16le','-'],{maxBuffer:1<<28});
  fs.unlinkSync(tmp);fs.writeFileSync(f,pcm);return pcm;
}
async function build(id){
  const s=S.find(x=>x.id===id),c=cast.stories[id];if(!s||!c)throw new Error('이야기나 배역표가 없음: '+id);
  const pages=[...s.p.map(p=>p[1]),s.lesson];
  const quotes=pages.join('\n').match(/"[^"]*"/g)||[];
  if(quotes.length!==c.lines.length)throw new Error(`${id}: 대사 ${quotes.length}개인데 lines는 ${c.lines.length}개`);
  const out=path.join(root,'audio',id);fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
  let q=0;const timing={v:1,pages:[]};
  for(let i=0;i<pages.length;i++){
    const parts=[sil(300)];let t=0.3;const marks=[];
    for(const sent of splitS(pages[i])){
      const st=t;
      const segs=sent.split(/("[^"]*")/).map(x=>x.trim()).filter(x=>x&&x!=='"');
      for(let k=0;k<segs.length;k++){
        const isQ=segs[k].startsWith('"');let role='narrator',text=segs[k];
        if(isQ){const who=c.lines[q++];role=c.cast[who];if(!role)throw new Error(`${id}: cast에 ${who} 없음`);text=text.replace(/"/g,'')}
        const pcm=await tts(text,role);parts.push(pcm);t+=pcm.length/2/RATE;
        if(k<segs.length-1){parts.push(sil(180));t+=.18}
      }
      marks.push([+st.toFixed(2),+t.toFixed(2)]);parts.push(sil(420));t+=.42;
    }
    const f=String(i+1).padStart(2,'0')+'.mp3';
    execFileSync('ffmpeg',['-v','error','-f','s16le','-ar',String(RATE),'-ac','1','-i','-','-af','loudnorm=I=-18:TP=-2','-ar',String(RATE),'-b:a','48k','-y',path.join(out,f)],{input:Buffer.concat(parts),maxBuffer:1<<28});
    timing.pages.push({f,d:+t.toFixed(2),s:marks});
    process.stdout.write(`${id} ${f} ${t.toFixed(1)}초\n`);
  }
  fs.writeFileSync(path.join(out,'timing.json'),JSON.stringify(timing));
}
const ids=process.argv.slice(2);
for(const id of ids)await build(id);
// 녹음이 있는 이야기 목록
const have=fs.readdirSync(path.join(root,'audio')).filter(d=>fs.existsSync(path.join(root,'audio',d,'timing.json'))).sort();
fs.writeFileSync(path.join(root,'audio/index.json'),JSON.stringify(have));
console.log('녹음 있는 이야기:',have.join(', '));
