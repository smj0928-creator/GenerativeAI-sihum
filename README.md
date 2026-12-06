# 생성형 AI 시험 대비 퀴즈

생성형 AI 기말 대비용 객관식·OX 퀴즈 웹앱입니다.

**바로 풀기:** https://smj0928-creator.github.io/GenerativeAI-sihum/

## 반별 문제 관리

- A반: 기존에 등록된 문제
- C반: 새로 추가하는 문제
- 시작 화면에서 A반, C반, 전체 중 출제할 반을 선택할 수 있습니다.
- 새 문제를 추가할 때는 해당 문제 객체에 `class: "C"`를 지정합니다. 기존 A반 문제는 `class: "A"`로 관리합니다.

## 기능

- 출제 범위 선택: 전체 / 객관식 / OX
- 객관식은 풀 때마다 보기 순서가 섞이고, 문제 순서 섞기도 선택할 수 있음
- 답을 고르면 바로 정답과 해설 표시
- 결과 화면에서 틀린 문제를 다시 보거나 틀린 문제만 다시 풀기
- 키보드 조작: 숫자 `1`~`5` 또는 `O`·`X` 키로 선택, `Enter`로 다음 문제

## 로컬 실행

빌드 과정 없이 `index.html`을 브라우저로 열면 됩니다.

## 문제 추가

[`data.js`](data.js)의 배열 끝에 같은 형식의 객체를 추가합니다.

```js
// 객관식: MULTIPLE_CHOICE_QUESTIONS
{
  topic: "주제",
  question: "문제",
  choices: ["보기1", "보기2", "보기3", "보기4", "보기5"],
  answerIndex: 0,        // choices 기준 0부터 시작하는 정답 위치
  explanation: "해설"
}

// OX: OX_QUESTIONS
{
  topic: "주제",
  question: "문제",
  answer: true,          // true = O, false = X
  explanation: "해설"
}
```

`main` 브랜치에 푸시하면 GitHub Pages에 자동으로 반영됩니다.
