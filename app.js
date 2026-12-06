// 퀴즈 앱 로직
// - 객관식: 출제할 때마다 보기 순서를 무작위로 섞음 (정답 번호가 바뀜)
// - OX: 원본 그대로 출제
// - 모든 화면 출력은 textContent 로만 처리하여 HTML 삽입(XSS)을 막음

"use strict";

(function () {
  const QUESTION_TYPE = Object.freeze({ MULTIPLE: "multiple", OX: "ox" });
  const CHOICE_NUMBER_LABELS = Object.freeze(["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧"]);
  const OX_LABELS = Object.freeze({ O: "O", X: "X" });

  // 화면 요소 참조
  const elements = {
    startScreen: document.getElementById("startScreen"),
    quizScreen: document.getElementById("quizScreen"),
    resultScreen: document.getElementById("resultScreen"),
    countAll: document.getElementById("countAll"),
    countMultiple: document.getElementById("countMultiple"),
    countOx: document.getElementById("countOx"),
    countClassA: document.getElementById("countClassA"),
    countClassC: document.getElementById("countClassC"),
    countClassAll: document.getElementById("countClassAll"),
    shuffleQuestionOrder: document.getElementById("shuffleQuestionOrder"),
    startButton: document.getElementById("startButton"),
    quitButton: document.getElementById("quitButton"),
    progressText: document.getElementById("progressText"),
    scoreText: document.getElementById("scoreText"),
    progressFill: document.getElementById("progressFill"),
    questionType: document.getElementById("questionType"),
    questionClass: document.getElementById("questionClass"),
    questionTopic: document.getElementById("questionTopic"),
    questionText: document.getElementById("questionText"),
    choiceList: document.getElementById("choiceList"),
    feedbackBox: document.getElementById("feedbackBox"),
    feedbackResult: document.getElementById("feedbackResult"),
    feedbackAnswer: document.getElementById("feedbackAnswer"),
    feedbackExplanation: document.getElementById("feedbackExplanation"),
    nextButton: document.getElementById("nextButton"),
    resultScore: document.getElementById("resultScore"),
    resultPercent: document.getElementById("resultPercent"),
    retryWrongButton: document.getElementById("retryWrongButton"),
    restartButton: document.getElementById("restartButton"),
    wrongSection: document.getElementById("wrongSection"),
    wrongList: document.getElementById("wrongList")
  };

  // 현재 풀이 상태
  const quizState = {
    questions: [],
    currentIndex: 0,
    correctCount: 0,
    isAnswered: false,
    wrongRecords: []
  };

  // 0 이상 maxExclusive 미만의 정수 난수를 만듦 (가능하면 crypto 사용)
  function getRandomInt(maxExclusive) {
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const randomBuffer = new Uint32Array(1);
      window.crypto.getRandomValues(randomBuffer);
      return randomBuffer[0] % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  }

  // 원본을 건드리지 않고 Fisher-Yates 방식으로 섞은 새 배열을 돌려줌
  function shuffleArray(sourceArray) {
    const shuffled = sourceArray.slice();
    for (let index = shuffled.length - 1; index > 0; index--) {
      const swapIndex = getRandomInt(index + 1);
      [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }
    return shuffled;
  }

  // 데이터 형식이 올바른 객관식 문제인지 검사함
  function isValidMultipleQuestion(item) {
    return item
      && typeof item.question === "string"
      && Array.isArray(item.choices)
      && item.choices.length >= 2
      && item.choices.every((choice) => typeof choice === "string")
      && Number.isInteger(item.answerIndex)
      && item.answerIndex >= 0
      && item.answerIndex < item.choices.length;
  }

  // 데이터 형식이 올바른 OX 문제인지 검사함
  function isValidOxQuestion(item) {
    return item && typeof item.question === "string" && typeof item.answer === "boolean";
  }

  // 객관식 원본 문제를 보기 순서가 섞인 출제용 문제로 변환함
  function buildMultipleQuestion(source) {
    const choiceEntries = source.choices.map((text, originalIndex) => ({
      text: text,
      isAnswer: originalIndex === source.answerIndex
    }));
    const shuffledChoices = shuffleArray(choiceEntries);
    return {
      type: QUESTION_TYPE.MULTIPLE,
      source: source,
      className: source.class || "A",
      topic: source.topic || "",
      question: source.question,
      choices: shuffledChoices.map((entry) => entry.text),
      answerIndex: shuffledChoices.findIndex((entry) => entry.isAnswer),
      explanation: source.explanation || ""
    };
  }

  // OX 원본 문제를 출제용 문제로 변환함 (순서 변경 없음)
  function buildOxQuestion(source) {
    return {
      type: QUESTION_TYPE.OX,
      source: source,
      className: source.class || "A",
      topic: source.topic || "",
      question: source.question,
      choices: [OX_LABELS.O, OX_LABELS.X],
      answerIndex: source.answer ? 0 : 1,
      explanation: source.explanation || ""
    };
  }

  // 원본 문제 객체 하나를 유형에 맞게 출제용 문제로 변환함
  function buildQuestionFromSource(source) {
    return Object.prototype.hasOwnProperty.call(source, "answerIndex")
      ? buildMultipleQuestion(source)
      : buildOxQuestion(source);
  }

  // 검증을 통과한 원본 문제 목록을 유형별로 가져옴
  // 선택된 반을 가져옴
  function getSelectedClass() {
    const checkedInput = document.querySelector('input[name="classMode"]:checked');
    const allowedClasses = ["A", "C", "all"];
    return checkedInput && allowedClasses.includes(checkedInput.value) ? checkedInput.value : "A";
  }

  // 선택된 반과 문제 유형에 맞는 문제 목록을 가져옴
  function getSourceQuestions(mode, classMode) {
    const selectedClass = classMode || getSelectedClass();
    const multipleSources = (typeof MULTIPLE_CHOICE_QUESTIONS !== "undefined" ? MULTIPLE_CHOICE_QUESTIONS : [])
      .filter(isValidMultipleQuestion)
      .filter((item) => selectedClass === "all" || (item.class || "A") === selectedClass);
    const oxSources = (typeof OX_QUESTIONS !== "undefined" ? OX_QUESTIONS : [])
      .filter(isValidOxQuestion)
      .filter((item) => selectedClass === "all" || (item.class || "A") === selectedClass);

    if (mode === QUESTION_TYPE.MULTIPLE) return multipleSources;
    if (mode === QUESTION_TYPE.OX) return oxSources;
    return multipleSources.concat(oxSources);
  }

  // 시작 화면에 반별·유형별 문항 수를 표시함
  function renderQuestionCounts() {
    elements.countClassA.textContent = getSourceQuestions("all", "A").length + "문항";
    elements.countClassC.textContent = getSourceQuestions("all", "C").length + "문항";
    elements.countClassAll.textContent = getSourceQuestions("all", "all").length + "문항";

    elements.countAll.textContent = getSourceQuestions("all").length + "문항";
    elements.countMultiple.textContent = getSourceQuestions(QUESTION_TYPE.MULTIPLE).length + "문항";
    elements.countOx.textContent = getSourceQuestions(QUESTION_TYPE.OX).length + "문항";
  }

  // 지정한 화면만 보이도록 전환함
  function showScreen(targetScreen) {
    [elements.startScreen, elements.quizScreen, elements.resultScreen].forEach((screen) => {
      screen.classList.toggle("is-active", screen === targetScreen);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // 원본 문제 목록으로 새 퀴즈를 시작함
  function startQuiz(sourceQuestions, shouldShuffleOrder) {
    if (sourceQuestions.length === 0) {
      console.warn("[Quiz] 출제할 문제가 없음");
      return;
    }
    const orderedSources = shouldShuffleOrder ? shuffleArray(sourceQuestions) : sourceQuestions.slice();
    quizState.questions = orderedSources.map(buildQuestionFromSource);
    quizState.currentIndex = 0;
    quizState.correctCount = 0;
    quizState.wrongRecords = [];
    showScreen(elements.quizScreen);
    renderCurrentQuestion();
  }

  // 선택된 출제 범위 값을 읽어옴
  function getSelectedMode() {
    const checkedInput = document.querySelector('input[name="quizMode"]:checked');
    const allowedModes = ["all", QUESTION_TYPE.MULTIPLE, QUESTION_TYPE.OX];
    return checkedInput && allowedModes.includes(checkedInput.value) ? checkedInput.value : "all";
  }

  // 상단 진행 상태(번호, 점수, 진행 바)를 갱신함
  function renderProgress() {
    const total = quizState.questions.length;
    const currentNumber = quizState.currentIndex + 1;
    elements.progressText.textContent = currentNumber + " / " + total;
    elements.scoreText.textContent = "정답 " + quizState.correctCount;
    elements.progressFill.style.width = ((quizState.currentIndex / total) * 100) + "%";
  }

  // 보기 버튼 하나를 만듦
  function createChoiceButton(question, choiceText, choiceIndex) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-button";
    button.dataset.choiceIndex = String(choiceIndex);

    if (question.type === QUESTION_TYPE.MULTIPLE) {
      const numberSpan = document.createElement("span");
      numberSpan.className = "choice-number";
      numberSpan.textContent = CHOICE_NUMBER_LABELS[choiceIndex] || String(choiceIndex + 1);
      const textSpan = document.createElement("span");
      textSpan.textContent = choiceText;
      button.append(numberSpan, textSpan);
      button.setAttribute("aria-label", (choiceIndex + 1) + "번: " + choiceText);
    } else {
      button.textContent = choiceText;
      button.setAttribute("aria-label", choiceText);
    }

    button.addEventListener("click", () => handleAnswer(choiceIndex));
    return button;
  }

  // 현재 문제를 화면에 그림
  function renderCurrentQuestion() {
    const question = quizState.questions[quizState.currentIndex];
    quizState.isAnswered = false;

    renderProgress();
    elements.questionType.textContent = question.type === QUESTION_TYPE.MULTIPLE ? "객관식" : "OX";
    elements.questionClass.textContent = question.className + "반";
    elements.questionTopic.textContent = question.topic;
    elements.questionText.textContent = question.question;

    elements.choiceList.replaceChildren();
    elements.choiceList.classList.toggle("is-ox", question.type === QUESTION_TYPE.OX);
    question.choices.forEach((choiceText, choiceIndex) => {
      elements.choiceList.appendChild(createChoiceButton(question, choiceText, choiceIndex));
    });

    elements.feedbackBox.hidden = true;
    elements.nextButton.hidden = true;
  }

  // 정답 보기를 사람이 읽을 수 있는 문자열로 만듦
  function formatAnswerLabel(question) {
    if (question.type === QUESTION_TYPE.OX) return question.choices[question.answerIndex];
    const numberLabel = CHOICE_NUMBER_LABELS[question.answerIndex] || String(question.answerIndex + 1);
    return numberLabel + " " + question.choices[question.answerIndex];
  }

  // 사용자가 고른 보기를 채점하고 피드백을 표시함
  function handleAnswer(selectedIndex) {
    if (quizState.isAnswered) return;
    const question = quizState.questions[quizState.currentIndex];
    if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= question.choices.length) return;

    quizState.isAnswered = true;
    const isCorrect = selectedIndex === question.answerIndex;

    if (isCorrect) {
      quizState.correctCount++;
    } else {
      quizState.wrongRecords.push({ question: question, selectedIndex: selectedIndex });
    }

    const choiceButtons = elements.choiceList.querySelectorAll(".choice-button");
    choiceButtons.forEach((button, buttonIndex) => {
      button.disabled = true;
      if (buttonIndex === question.answerIndex) button.classList.add("is-correct");
      if (buttonIndex === selectedIndex && !isCorrect) button.classList.add("is-wrong");
    });

    elements.feedbackBox.classList.toggle("is-wrong", !isCorrect);
    elements.feedbackResult.textContent = isCorrect ? "정답" : "오답";
    elements.feedbackAnswer.textContent = "정답: " + formatAnswerLabel(question);
    elements.feedbackExplanation.textContent = question.explanation ? "해설: " + question.explanation : "";
    elements.feedbackExplanation.hidden = !question.explanation;
    elements.feedbackBox.hidden = false;

    const isLastQuestion = quizState.currentIndex === quizState.questions.length - 1;
    elements.nextButton.textContent = isLastQuestion ? "결과 보기" : "다음 문제";
    elements.nextButton.hidden = false;
    elements.scoreText.textContent = "정답 " + quizState.correctCount;
    elements.nextButton.focus({ preventScroll: true });
  }

  // 다음 문제로 넘어가거나 마지막이면 결과 화면을 보여줌
  function goToNextQuestion() {
    if (!quizState.isAnswered) return;
    if (quizState.currentIndex < quizState.questions.length - 1) {
      quizState.currentIndex++;
      renderCurrentQuestion();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      renderResult();
    }
  }

  // 틀린 문제 목록 항목 하나를 만듦
  function createWrongListItem(record) {
    const question = record.question;
    const listItem = document.createElement("li");

    const questionParagraph = document.createElement("p");
    questionParagraph.className = "wrong-question";
    questionParagraph.textContent = question.question;

    const selectedLabel = question.type === QUESTION_TYPE.OX
      ? question.choices[record.selectedIndex]
      : (CHOICE_NUMBER_LABELS[record.selectedIndex] || "") + " " + question.choices[record.selectedIndex];

    const selectedParagraph = document.createElement("p");
    selectedParagraph.className = "wrong-detail";
    selectedParagraph.textContent = "내 답: " + selectedLabel;

    const answerParagraph = document.createElement("p");
    answerParagraph.className = "wrong-detail";
    const answerStrong = document.createElement("strong");
    answerStrong.textContent = "정답: " + formatAnswerLabel(question);
    answerParagraph.appendChild(answerStrong);

    listItem.append(questionParagraph, selectedParagraph, answerParagraph);

    if (question.explanation) {
      const explanationParagraph = document.createElement("p");
      explanationParagraph.className = "wrong-detail";
      explanationParagraph.textContent = "해설: " + question.explanation;
      listItem.appendChild(explanationParagraph);
    }
    return listItem;
  }

  // 결과 화면을 그림
  function renderResult() {
    const total = quizState.questions.length;
    const percent = total === 0 ? 0 : Math.round((quizState.correctCount / total) * 100);
    elements.progressFill.style.width = "100%";
    elements.resultScore.textContent = quizState.correctCount + " / " + total;
    elements.resultPercent.textContent = "정답률 " + percent + "%";

    const hasWrong = quizState.wrongRecords.length > 0;
    elements.retryWrongButton.hidden = !hasWrong;
    elements.wrongSection.hidden = !hasWrong;
    elements.wrongList.replaceChildren(...quizState.wrongRecords.map(createWrongListItem));

    showScreen(elements.resultScreen);
  }

  // 틀린 문제만 모아 보기를 다시 섞어 재출제함
  function retryWrongQuestions() {
    const wrongSources = quizState.wrongRecords.map((record) => record.question.source);
    startQuiz(wrongSources, elements.shuffleQuestionOrder.checked);
  }

  // 키보드 입력(숫자, O/X, Enter)을 처리함
  function handleKeyDown(event) {
    if (!elements.quizScreen.classList.contains("is-active")) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const question = quizState.questions[quizState.currentIndex];
    if (!question) return;

    if (event.key === "Enter" && quizState.isAnswered) {
      event.preventDefault();
      goToNextQuestion();
      return;
    }
    if (quizState.isAnswered) return;

    if (question.type === QUESTION_TYPE.MULTIPLE && /^[1-9]$/.test(event.key)) {
      handleAnswer(Number(event.key) - 1);
    } else if (question.type === QUESTION_TYPE.OX) {
      const pressedKey = event.key.toUpperCase();
      if (pressedKey === "O") handleAnswer(0);
      if (pressedKey === "X") handleAnswer(1);
    }
  }

  // 이벤트를 연결하고 초기 화면을 준비함
  function initialize() {
    renderQuestionCounts();
    document.querySelectorAll('input[name="classMode"]').forEach((input) => {
      input.addEventListener("change", renderQuestionCounts);
    });
    elements.startButton.addEventListener("click", () => {
      startQuiz(getSourceQuestions(getSelectedMode(), getSelectedClass()), elements.shuffleQuestionOrder.checked);
    });
    elements.nextButton.addEventListener("click", goToNextQuestion);
    elements.quitButton.addEventListener("click", () => showScreen(elements.startScreen));
    elements.restartButton.addEventListener("click", () => showScreen(elements.startScreen));
    elements.retryWrongButton.addEventListener("click", retryWrongQuestions);
    document.addEventListener("keydown", handleKeyDown);
  }

  initialize();
})();
