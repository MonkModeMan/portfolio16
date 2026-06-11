const stages = ["commit", "test", "build", "deploy"];
const stageLabels = {
  idle: "待機中",
  running: "実行中",
  success: "成功",
  failed: "失敗",
  waiting: "承認待ち",
};

const elements = {
  commitMessage: document.querySelector("#commitMessage"),
  targetEnv: document.querySelector("#targetEnv"),
  deployMode: document.querySelector("#deployMode"),
  breakTests: document.querySelector("#breakTests"),
  breakBuild: document.querySelector("#breakBuild"),
  runButton: document.querySelector("#runButton"),
  approveButton: document.querySelector("#approveButton"),
  resetButton: document.querySelector("#resetButton"),
  logList: document.querySelector("#logList"),
  lessonText: document.querySelector("#lessonText"),
};

let awaitingApproval = false;
let running = false;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setStage(stageName, state) {
  const card = document.querySelector(`[data-stage="${stageName}"]`);
  const status = card.querySelector(".stage-status");
  card.classList.remove("is-running", "is-success", "is-failed", "is-waiting");
  if (state !== "idle") {
    card.classList.add(`is-${state}`);
  }
  status.textContent = stageLabels[state];
}

function resetStages() {
  stages.forEach((stage) => setStage(stage, "idle"));
}

function addLog(message) {
  const item = document.createElement("li");
  item.textContent = message;
  elements.logList.append(item);
}

function clearLog() {
  elements.logList.replaceChildren();
}

function setLesson(message) {
  elements.lessonText.textContent = message;
}

function setControlsDisabled(disabled) {
  running = disabled;
  elements.runButton.disabled = disabled;
  elements.breakTests.disabled = disabled;
  elements.breakBuild.disabled = disabled;
  elements.targetEnv.disabled = disabled;
  elements.deployMode.disabled = disabled;
  elements.commitMessage.disabled = disabled;
}

function getCommitTitle() {
  const value = elements.commitMessage.value.trim();
  return value || "小さなコード変更";
}

async function runPipeline() {
  if (running) return;

  awaitingApproval = false;
  elements.approveButton.disabled = true;
  clearLog();
  resetStages();
  setControlsDisabled(true);

  const commitTitle = getCommitTitle();
  const env = elements.targetEnv.value;
  const mode = elements.deployMode.value;

  setLesson("push をきっかけに GitHub Actions が起動しました。ここから確認作業が自動で進みます。");
  setStage("commit", "running");
  addLog(`GitHub に push: ${commitTitle}`);
  await wait(700);
  setStage("commit", "success");
  addLog("workflow が開始されました。");

  setStage("test", "running");
  addLog("CI: テスト、Lint、型チェックを実行中。");
  await wait(900);
  if (elements.breakTests.checked) {
    setStage("test", "failed");
    setLesson("テストが失敗したため、ビルドにもデプロイにも進みません。CI は壊れた変更を早く止めるための門番です。");
    addLog("テスト失敗: この変更は本番へ出しません。");
    setControlsDisabled(false);
    return;
  }
  setStage("test", "success");
  addLog("テスト成功: 変更は次の確認へ進めます。");

  setStage("build", "running");
  addLog("CI: アプリを公開できる形にビルド中。");
  await wait(900);
  if (elements.breakBuild.checked) {
    setStage("build", "failed");
    setLesson("ビルドが失敗したため、成果物が作れません。CD は確認済みの成果物だけを届ける仕組みです。");
    addLog("ビルド失敗: デプロイ可能な成果物がありません。");
    setControlsDisabled(false);
    return;
  }
  setStage("build", "success");
  addLog("ビルド成功: デプロイ可能な成果物ができました。");

  setStage("deploy", "running");
  await wait(700);

  if (mode === "delivery") {
    awaitingApproval = true;
    setStage("deploy", "waiting");
    elements.approveButton.disabled = false;
    setLesson("Continuous Delivery では、公開できる状態まで自動で準備し、最後の反映は人が承認します。");
    addLog(`${env} へ反映する準備が完了。承認待ちです。`);
    setControlsDisabled(false);
    elements.approveButton.disabled = false;
    return;
  }

  setStage("deploy", "success");
  setLesson("Continuous Deployment では、CI が成功した変更だけを自動で公開します。手作業ではなく、決めた条件が本番反映を判断します。");
  addLog(`${env} へ自動デプロイしました。`);
  setControlsDisabled(false);
}

function approveDeploy() {
  if (!awaitingApproval) return;

  const env = elements.targetEnv.value;
  awaitingApproval = false;
  setStage("deploy", "success");
  elements.approveButton.disabled = true;
  setLesson("承認によりデプロイが完了しました。Delivery は自動で準備し、人間が最後の公開判断を残す方式です。");
  addLog(`${env} への反映を承認。デプロイ完了。`);
}

function resetApp() {
  awaitingApproval = false;
  setControlsDisabled(false);
  elements.approveButton.disabled = true;
  clearLog();
  resetStages();
  setLesson("変更内容と条件を決めて、パイプラインを実行してください。CI が成功したものだけが CD に進みます。");
}

elements.runButton.addEventListener("click", runPipeline);
elements.approveButton.addEventListener("click", approveDeploy);
elements.resetButton.addEventListener("click", resetApp);

resetApp();
