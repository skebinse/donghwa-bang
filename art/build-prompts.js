// 삽화 프롬프트 만들기: node art/build-prompts.js
// stories.js의 장면 설명 + style.md + characters.json → art/prompts.json, art/prompts.md
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
global.window={};eval(fs.readFileSync(path.join(root,'stories.js'),'utf8'));
const style=fs.readFileSync(path.join(__dirname,'style.md'),'utf8').match(/```\n([\s\S]*?)\n```/)[1].trim();
const chars=JSON.parse(fs.readFileSync(path.join(__dirname,'characters.json'),'utf8'));
const make=(id,title,scene)=>`${style}\n\n이야기: ${title}\n등장인물: ${chars[id]||'-'}\n장면: ${scene}`;
const list=[{file:'img/hero.webp',story:'',prompt:`${style}\n\n장면: ${chars._hero}`}];
for(const s of window.STORIES){
  if(!chars[s.id])throw new Error('characters.json에 '+s.id+' 없음');
  list.push({file:`img/${s.id}/cover.webp`,story:s.id,prompt:make(s.id,s.t,`이야기 "${s.t}"의 표지. ${s.sub}. 주인공들이 함께 나오는 대표 장면, 위쪽에 제목을 넣을 여백.`)});
  s.p.forEach((p,i)=>{if(p[0])list.push({file:`img/${s.id}/${String(i+1).padStart(2,'0')}.webp`,story:s.id,prompt:make(s.id,s.t,p[0]+'. 본문: '+p[1])})});
}
fs.writeFileSync(path.join(__dirname,'prompts.json'),JSON.stringify(list,null,1));
let md='# 삽화 프롬프트\n\n`node art/build-prompts.js`로 만든 파일입니다. 직접 고치지 말고 `stories.js`, `style.md`, `characters.json`을 고친 뒤 다시 만드세요.\n\n';
let cur=null;for(const x of list){const t=x.story?window.STORIES.find(s=>s.id===x.story).t:'대표 그림';if(t!==cur){md+=`\n## ${t}\n`;cur=t}md+=`\n### ${x.file}\n\n\`\`\`\n${x.prompt}\n\`\`\`\n`}
fs.writeFileSync(path.join(__dirname,'prompts.md'),md);
console.log(list.length+'장 프롬프트 생성');
