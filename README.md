# 레드 드래곤 볼륨 컨트롤러

좌우로 움직여 음량을 조절하는 가로형 볼륨 컨트롤러입니다. 왼쪽에 레드 드래곤의 머리가 있고, 드래곤이 뿜는 부채꼴 불이 볼륨 표시 역할을 합니다. 불 끝에 달린 불씨 손잡이를 오른쪽으로 끌면 불이 길어지고 넓어집니다.

**체험해 보기**: [https://lgm1007-playground.ourz.workers.dev/play/red-dragon-volume](https://lgm1007-playground.ourz.workers.dev/play/red-dragon-volume)

<img src="./docs/demo.gif" width="640" alt="볼륨을 0에서 100으로 올렸다가 다시 0으로 내리는 시연. 드래곤이 쉬다가 눈을 뜨고 불을 뿜고, 불이 커졌다가 줄어들면 다시 눈을 감는다" />

- 볼륨을 내리면 불이 줄어들고, 0이 되면 드래곤이 눈을 감고 고개를 떨군 채 쉽니다.
- 볼륨을 올리면 드래곤이 눈을 뜨고 입을 벌려 불을 뿜습니다. 값이 클수록 불이 커지고, 머리 뒤의 볏이 부채처럼 펼쳐지고, 눈이 빛납니다.

빌드 도구와 외부 의존성이 없습니다. `index.html`, CSS, ES 모듈 JS만으로 동작하고 드래곤과 불은 모두 canvas에 코드로 그립니다. 이미지 파일, 웹폰트, CDN을 불러오지 않습니다. 실제 소리는 나지 않습니다.

## 시연 화면

| 볼륨 0 | 볼륨 50 | 볼륨 100 |
| :---: | :---: | :---: |
| <img src="./docs/screenshots/rest.png" width="280" alt="드래곤이 눈을 감고 고개를 떨군 채 쉬고 있다. 불은 없고 불씨 손잡이는 맨 왼쪽에 식어 있다" /> | <img src="./docs/screenshots/mid.png" width="280" alt="드래곤이 눈을 뜨고 불을 뿜는다. 부채꼴 불이 길의 절반까지 뻗어 있다" /> | <img src="./docs/screenshots/roar.png" width="280" alt="드래곤이 눈을 부릅뜨고 큰 불을 뿜는다. 부채꼴 불이 길 끝까지 가득 찼다" /> |
| 눈을 감고 쉰다 | 눈을 뜨고 불을 뿜는다 | 큰 불을 뿜는다 |

## 값에 따른 모습

| 볼륨 | 드래곤 | 불 |
| --- | --- | --- |
| 0 | 눈을 감고 고개를 떨군 채 쉰다. 머리 위로 z가 떠오른다 | 없다. 불씨 손잡이는 식어 있다 |
| 1 ~ 25 | 고개를 들고 눈을 조금씩 뜬다 | 입 앞에 작은 불이 생긴다 |
| 26 ~ 64 | 눈을 다 뜨고 입을 벌린다. 볏이 점점 선다 | 부채꼴이 길어지고 넓어진다 |
| 65 ~ 100 | 눈매가 사나워지고 눈이 빛난다. 볏이 활짝 펼쳐진다 | 길 끝까지 뻗는다 |

눈 뜬 정도, 입 벌린 각도, 고개 높이, 볏이 펼쳐진 정도, 불의 길이는 값에 따라 연속으로 바뀝니다. 오른쪽 아래 숫자가 현재 값입니다.

## 조작

| 입력 | 동작 |
| --- | --- |
| 불씨 손잡이를 좌우로 드래그(마우스·터치) | 움직인 만큼 값이 바뀐다 |
| 부채꼴 길의 한 지점을 클릭 | 그 자리의 값으로 바로 옮긴다. 누른 채 끌면 이어서 조절된다 |
| 드래곤을 잡고 좌우로 드래그 | 값이 튀지 않고 움직인 만큼 바뀐다 |
| 마우스 휠 | 위로 굴리거나 오른쪽으로 밀면 커지고 반대로 하면 작아진다 |
| `→` `↑` / `←` `↓` | 1씩 올리고 내린다. `Shift`와 함께 누르면 10씩 |
| `Page Up` / `Page Down` | 10씩 올리고 내린다 |
| `Home` / `End` | 0 / 100 |

## 로컬에서 열기

ES 모듈을 쓰기 때문에 `index.html` 파일을 직접 열면 동작하지 않습니다. 이 폴더에서 정적 서버를 띄웁니다.

```bash
python3 -m http.server 4341
```

그런 다음 브라우저에서 `http://localhost:4341` 을 엽니다. 다른 정적 서버를 써도 됩니다.

처음 값은 20입니다. 주소에 `?value=70` 처럼 붙이면 그 값으로 시작합니다.

## iframe 으로 넣기

폴더를 그대로 정적 서버에 올리고 iframe 으로 불러옵니다. 상대 경로만 쓰므로 어느 하위 경로에 두어도 됩니다.

```html
<iframe
  id="dragon"
  src="./red-dragon-volume/index.html?value=30"
  title="레드 드래곤 볼륨 컨트롤러"
  style="width: 100%; aspect-ratio: 2 / 1; border: 0"
></iframe>
```

그림의 비율은 2:1 이고 둘레에 16px 여백이 있습니다. 컨트롤러는 iframe 크기에 맞춰 스스로 크기를 정하고 스크롤이 생기지 않습니다. iframe 비율은 2:1 이 가장 크게 보이고, 16:9 에서는 위아래에 여백이 조금 남습니다. 배경색은 `#0a0a0b` 입니다.

### 메시지

iframe 과 바깥 창은 `postMessage` 로 값을 주고받습니다.

| 방향 | 메시지 | 때 |
| --- | --- | --- |
| iframe → 바깥 | `{ type: 'red-dragon-volume:ready', value }` | 준비되면 한 번 |
| iframe → 바깥 | `{ type: 'red-dragon-volume:change', value }` | 값이 바뀔 때마다 |
| 바깥 → iframe | `{ type: 'red-dragon-volume:set', value: 숫자 }` | 값을 정하고 싶을 때 |

`value` 는 0~100 정수입니다. `set` 으로 받은 값은 0~100 범위로 맞추고 반올림합니다. 값이 실제로 바뀌면 `change` 메시지가 다시 나갑니다.

```js
const frame = document.getElementById('dragon');

window.addEventListener('message', (event) => {
  if (event.source !== frame.contentWindow) return;
  const { type, value } = event.data ?? {};
  if (type === 'red-dragon-volume:ready' || type === 'red-dragon-volume:change') {
    player.volume = value / 100; // 0~100 을 0~1 로 바꾼다
  }
});

// 바깥에서 값을 정한다.
frame.contentWindow.postMessage({ type: 'red-dragon-volume:set', value: 70 }, '*');
```

## 같은 페이지에 직접 넣기

`styles.css` 와 `src/` 를 복사하고 아래 마크업을 넣습니다. 바깥 상자의 너비와 높이는 꼭 지정합니다.

```html
<link rel="stylesheet" href="./red-dragon-volume/styles.css" />

<div style="width: 640px; height: 340px">
  <div class="app" id="app">
    <div
      class="controller"
      id="controller"
      role="slider"
      tabindex="0"
      aria-label="볼륨"
      aria-orientation="horizontal"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow="20"
    >
      <canvas id="stage" aria-hidden="true"></canvas>
    </div>
  </div>
</div>

<script type="module">
  import './red-dragon-volume/src/main.js';

  const controller = document.getElementById('controller');
  controller.addEventListener('red-dragon-volume:change', (event) => {
    console.log(event.detail.value);
  });
</script>
```

| 이름 | 설명 |
| --- | --- |
| `red-dragon-volume:change` 이벤트 | 값이 바뀔 때마다 `#controller` 에서 발생한다. `event.detail.value` 는 0~100 정수 |
| `window.redDragonVolume.value` | 현재 값 |
| `window.redDragonVolume.set(70)` | 값을 정한다. 값이 바뀌면 이벤트도 발생한다 |

요소를 `id` 로 찾으므로 한 페이지에 하나만 넣을 수 있고, `app`, `controller`, `stage` 를 다른 요소의 `id` 로 쓰면 안 됩니다. 컨트롤러 위에서 휠을 굴리면 값이 바뀌고 페이지는 스크롤되지 않습니다.

## 접근성

- 컨트롤러는 `role="slider"` 이고 `aria-orientation="horizontal"`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` 를 값에 맞춰 갱신합니다. `aria-valuetext` 에는 값과 드래곤의 상태 설명이 들어갑니다.
- 탭으로 포커스를 줄 수 있고 키보드만으로 조절할 수 있습니다.
- `prefers-reduced-motion: reduce` 에서는 불의 일렁임, 불티, 숨쉬기, 볏의 흔들림, 떠오르는 z 를 멈추고 값에 따른 변화만 남깁니다.

## 폴더 구조

```
red-dragon-volume/
├── index.html      시연 페이지
├── styles.css      컨트롤러 상자와 포커스 표시
├── src/
│   ├── main.js     크기 맞춤, 조작, 접근성 속성, 값 변경 알림
│   ├── scene.js    드래곤 머리, 부채꼴 길, 불, 불씨 손잡이 그림
│   └── util.js     보간과 고정 난수 도구
├── docs/
│   ├── demo.gif      README 에 쓰는 시연 영상
│   └── screenshots/  README 에 쓰는 실행 화면
├── README.md
└── .gitignore
```

그림은 1600×800 좌표를 기준으로 그리고 화면 크기와 기기 픽셀 비율에 맞춰 키우거나 줄입니다. 부채꼴의 각도와 길이, 색은 `src/scene.js` 위쪽의 상수로 바꿉니다. 드래곤은 이 프로젝트를 위해 직접 그린 것입니다.
