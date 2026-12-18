# 옛날옛적 동화방

아이에게 읽어주는 한국 전래동화 사이트입니다. 빌드 없이 정적 파일만으로 동작합니다.

## 구성

```
index.html   화면, 스타일, 읽기·검색 기능, 광고 설정
privacy.html 개인정보처리방침
stories.js   이야기 데이터 (27편)
img/         삽화 (선택)
```

## 실행

`index.html`을 브라우저로 열면 됩니다. 삽화 파일을 불러오려면 로컬 서버로 여는 것이 안전합니다.

```bash
npx serve .        # 또는 python3 -m http.server
```

## 배포 (GitHub Pages)

`main`에 푸시하면 `.github/workflows/pages.yml`이 자동으로 배포합니다. 처음 한 번만 설정이 필요합니다.

1. 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 바꿉니다.
2. **Actions** 탭에서 *Deploy to GitHub Pages*를 실행하거나(`Run workflow`), `main`에 아무 커밋이나 푸시합니다.
3. 주소: `https://skebinse.github.io/donghwa-bang/`

비공개 저장소에서 Pages를 쓰려면 GitHub Pro 이상 요금제가 필요합니다. 무료 계정이면 저장소를 공개로 바꿔야 합니다. Pages 사이트 자체는 어느 경우든 누구나 볼 수 있습니다.

Netlify, Vercel 등 다른 정적 호스팅에도 그대로 올릴 수 있습니다.

## 기능

- 한 장씩 넘기기 (버튼, 키보드 ← →, 스와이프)
- 읽어주기: 기기의 한국어 음성으로 읽고 자동으로 넘김
- 잠자리 모드, 글자 크기 조절
- 읽던 장 기억 (localStorage)
- 제목 검색: 제목·소개·주제에서 찾고, 초성(ㅎㅂ → 흥부와 놀부)도 지원
- 마지막 장: 교훈과 아이와 나눌 질문
- `#heungbu`처럼 이야기별 바로가기 주소


## 광고 (Google AdSense)

광고 자리는 **책장 아래**와 **이야기 마지막 장**(교훈·질문 아래) 두 곳입니다. 아이가 읽는 본문 장에는 광고를 두지 않습니다.

- 설정은 `index.html`의 `const ADS={client:'',slots:{home:'',end:''}}` 한 줄입니다.
- 비어 있으면 광고 자리는 숨겨집니다. 주소 끝에 `?ads=preview`를 붙이면 자리만 미리 볼 수 있습니다.
- AdSense 승인 후 `client`에 `ca-pub-…`, `slots`에 광고 단위 ID를 넣고 푸시하면 광고가 나옵니다.
- 어린이가 함께 보는 사이트라 맞춤형 광고를 요청하지 않도록(`requestNonPersonalizedAds`) 해 두었습니다.
- AdSense가 안내하는 `ads.txt`는 저장소 루트에 두면 배포에 함께 포함됩니다.
- AdSense 심사에 필요한 개인정보처리방침은 `privacy.html`입니다. 문의처를 채워 넣으세요.

## 이야기 추가·수정

`stories.js`의 `window.STORIES` 배열에 항목을 추가합니다.

```js
{id:'example', t:'제목', sub:'한 줄 소개', age:'5세+', min:6, tag:'주제', color:'#f6c77a',
 p:[
  ['장면 설명 (삽화 의뢰용)', '본문 2~3문장'],
 ],
 lesson:'이야기가 주는 마음',
 ask:['아이에게 던질 질문', '...']}
```

`id`는 영문 소문자·숫자·하이픈만 씁니다. 주소와 삽화 폴더 이름으로 쓰입니다.

## 삽화 넣기

정해진 이름으로 파일을 넣으면 삽화 자리가 자동으로 그림으로 바뀝니다. 권장 비율은 16:9, 형식은 webp입니다 (`index.html`의 `IMG` 상수로 확장자 변경 가능).

```
img/hero.webp            맨 위 대표 그림
img/<id>/cover.webp      표지
img/<id>/04.webp         4장 (장면 설명이 있는 장만, 번호는 두 자리)
```

이야기마다 핵심 장면 3장과 표지에만 그림이 들어갑니다 (모두 27편 × 4장 + 대표 그림 1장 = 109장). 장면 설명은 `stories.js`의 `p` 배열 첫 번째 값에 있고, 설명이 빈 장(`''`)은 글만 보입니다. 그림을 더 넣고 싶은 장이 있으면 설명을 적으면 삽화 자리가 생깁니다.


### 그림 생성 프롬프트

`art/` 폴더에 그림 109장 분량의 생성 프롬프트가 있습니다.

- `art/style.md`: 모든 그림에 공통으로 들어가는 화풍 지침
- `art/characters.json`: 이야기별 인물 설정 (장마다 같은 모습으로 그리기 위함)
- `art/prompts.md`: 사람이 읽고 ChatGPT 등에 붙여 넣기 좋은 형태
- `art/prompts.json`: 스크립트로 한 장씩 돌리기 좋은 형태 (`file`, `story`, `prompt`)

장면이나 인물 설정을 고친 뒤에는 `node art/build-prompts.js`로 다시 만듭니다.

| id | 제목 | 장 수 | 삽화 장 |
|---|---|---|---|
| heungbu | 흥부와 놀부 | 10 | 4, 7, 9 |
| kongjwi | 콩쥐 팥쥐 | 9 | 4, 6, 8 |
| haenim | 해님 달님 | 9 | 2, 7, 9 |
| tokki | 토끼와 자라 | 8 | 3, 4, 7 |
| hokburi | 혹부리 영감 | 8 | 3, 4, 8 |
| hyeongje | 의좋은 형제 | 8 | 1, 5, 7 |
| seonnyeo | 선녀와 나무꾼 | 9 | 4, 7, 9 |
| dokki | 금도끼 은도끼 | 8 | 2, 4, 6 |
| gyeonu | 견우와 직녀 | 8 | 1, 4, 7 |
| patjuk | 팥죽 할멈과 호랑이 | 8 | 2, 4, 7 |
| kkachi | 은혜 갚은 까치 | 8 | 2, 5, 8 |
| gaeguri | 청개구리 | 6 | 1, 2, 6 |
| matdol | 바닷물은 왜 짤까 | 7 | 1, 4, 7 |
| banggwi | 방귀쟁이 며느리 | 9 | 4, 7, 9 |
| gotgam | 호랑이와 곶감 | 8 | 2, 4, 6 |
| sogadoen | 소가 된 게으름뱅이 | 8 | 1, 4, 7 |
| saemmul | 젊어지는 샘물 | 8 | 3, 4, 7 |
| ureong | 우렁 각시 | 8 | 2, 5, 8 |
| jaepan | 토끼의 재판 | 8 | 1, 6, 7 |
| buchae | 빨간 부채 파란 부채 | 9 | 2, 4, 7 |
| gaegoyang | 개와 고양이 | 9 | 2, 5, 7 |
| kkuldanji | 훈장님의 꿀단지 | 8 | 2, 4, 7 |
| banjjogi | 반쪽이 | 8 | 2, 4, 6 |
| daseot | 재주 많은 다섯 친구 | 9 | 3, 5, 8 |
| joppal | 좁쌀 한 톨로 장가든 총각 | 8 | 2, 5, 8 |
| juljuri | 줄줄이 꿴 호랑이 | 8 | 2, 5, 8 |
| jihye | 지혜로운 아이 | 8 | 1, 5, 7 |

## 저작권

전래동화의 줄거리는 작자 미상의 구전 설화로 퍼블릭 도메인입니다. 이 저장소의 본문은 그 줄거리를 바탕으로 새로 쓴 것입니다. 시중 출판본의 문장이나 삽화를 옮겨 쓰지 마세요.
