/** The three screens: the list of tests, the test itself and the result. */
import "./style.css";
import { byTopic, clock, isRight, problems, score, shuffled, stageTitle, type Answers, type Exam, type Question, type Result } from "./exam";

/** Every file in tests/, with the stage folder it is in. Adding a file there adds a test here. */
const TESTS: { stage: string; exam: Exam }[] = Object.entries(import.meta.glob<Omit<Exam, "id">>("../tests/*/*.json", { eager: true, import: "default" }))
  .map(([path, e]) => {
    const [stage, file] = path.split("/").slice(-2);
    return { stage, exam: { ...e, id: file.replace(".json", "") } };
  })
  .sort((a, b) => `${a.stage}/${a.exam.id}`.localeCompare(`${b.stage}/${b.exam.id}`, "en", { numeric: true }));
const EXAMS = TESTS.map((t) => t.exam);
const STAGES = [...new Set(TESTS.map((t) => t.stage))];
/** Stages you have folded away. Forgotten when the page is reloaded. */
const folded = new Set<string>();

/** A test you have started. Kept in the browser, so a refresh doesn't lose it. The clock keeps running. */
interface Running { examId: string; startedAt: number; orders: Record<string, number[]>; answers: Answers }
const KEY = "test-exam-running";

const app = document.querySelector<HTMLDivElement>("#app")!;
const announce = document.querySelector<HTMLDivElement>("#announce")!;
let timer = 0;

type Child = Node | string | false | undefined;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<Omit<HTMLElementTagNameMap[K], "style">> = {}, ...children: Child[]) {
  const el = document.createElement(tag);
  Object.assign(el, props);
  el.append(...children.filter((c): c is Node | string => c !== false && c !== undefined));
  return el;
}

function show(...content: Child[]) {
  clearInterval(timer);
  app.replaceChildren(...content.filter((c): c is Node | string => c !== false && c !== undefined));
  window.scrollTo(0, 0);
}

function ask(message: string, no: string, yes: string): Promise<boolean> {
  const dialog = document.querySelector<HTMLDialogElement>("#ask")!;
  const [noButton, yesButton] = dialog.querySelectorAll("button");
  dialog.querySelector("p")!.textContent = message;
  noButton.textContent = no;
  yesButton.textContent = yes;
  dialog.returnValue = "";
  noButton.onclick = () => dialog.close("no");
  yesButton.onclick = () => dialog.close("yes");
  dialog.showModal();
  return new Promise((done) => { dialog.onclose = () => done(dialog.returnValue === "yes"); });
}

const when = (iso: string) => new Date(iso).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
const percent = (r: Result) => Math.round((r.score / r.total) * 100);

// ---------- List of tests ----------

async function home() {
  let results: Result[] = [];
  let failed = false;
  try {
    const res = await fetch("/api/results");
    if (!res.ok) throw new Error();
    results = await res.json();
  } catch { failed = true; }
  show(
    h("header", { className: "top" }, h("h1", {}, "Test Exam")),
    h("main", {},
      failed && h("p", { className: "warning" }, "Your past results could not be loaded. Is the app still running in the terminal?"),
      ...STAGES.map((stage) => stageBox(stage, results)),
      !EXAMS.length && h("p", {}, "There are no tests yet. Add one to the tests folder."),
    ),
  );
}

/** One stage: its general test first, then its topic tests. */
function stageBox(stage: string, results: Result[]) {
  const exams = TESTS.filter((t) => t.stage === stage).map((t) => t.exam);
  const topics = exams.filter((e) => e.id.startsWith("topic-"));
  const general = exams.filter((e) => !topics.includes(e));
  const taken = exams.filter((e) => results.some((r) => r.examId === e.id)).length;
  const cards = (list: Exam[]) => list.map((e) => card(e, results.filter((r) => r.examId === e.id)));
  const box = h("details", { className: "stage", open: !folded.has(stage) },
    h("summary", {}, h("h2", {}, stageTitle(stage)), h("span", { className: "soft" }, `${exams.length} ${exams.length === 1 ? "test" : "tests"}, ${taken} taken`)),
    h("div", { className: "tests" },
      ...cards(general),
      topics.length > 0 && h("h3", {}, "One topic at a time"),
      ...cards(topics)),
  );
  box.ontoggle = () => { if (box.open) folded.delete(stage); else folded.add(stage); };
  return box;
}

function card(exam: Exam, results: Result[]) {
  const wrong = problems(exam);
  return h("section", { className: "card" },
    h("h3", {}, exam.title),
    h("p", {}, exam.description),
    wrong.length
      ? h("p", { className: "warning" }, `This test file has mistakes: ${wrong.join("; ")}.`)
      : h("p", { className: "soft" }, `${exam.questions.length} questions, ${exam.minutes} minutes. The clock starts right away.`),
    !wrong.length && h("button", { className: "main", onclick: () => start(exam) }, results.length ? "Take it again" : "Start test"),
    results.length > 0 && h("h4", {}, "Past results"),
    results.length > 0 && h("ul", { className: "past" }, ...results.map((r) =>
      h("li", {}, h("button", { onclick: () => result(exam, r) }, h("b", {}, `${r.score} / ${r.total}`), h("span", {}, when(r.finishedAt)), h("span", { className: "soft" }, "Review"))))),
  );
}

// ---------- The test ----------

function start(exam: Exam) {
  const orders = Object.fromEntries(exam.questions.map((q) => [q.id, shuffled(q.options.length)]));
  take(exam, { examId: exam.id, startedAt: Date.now(), orders, answers: {} });
}

function take(exam: Exam, running: Running) {
  const keep = () => localStorage.setItem(KEY, JSON.stringify(running));
  keep();
  const deadline = running.startedAt + exam.minutes * 60_000;
  const total = exam.questions.length;
  let finished = false;

  const time = h("span", { className: "time" });
  const count = h("span", { className: "soft" });
  const updateCount = () => { count.textContent = `${Object.keys(running.answers).length} of ${total} answered`; };

  const finish = (outOfTime: boolean) => {
    if (finished) return;
    finished = true;
    clearInterval(timer);
    document.querySelector<HTMLDialogElement>("#ask")!.close("no");
    localStorage.removeItem(KEY);
    const end = Math.min(Date.now(), deadline);
    const r: Result = {
      examId: exam.id, finishedAt: new Date(end).toISOString(), seconds: Math.round((end - running.startedAt) / 1000),
      score: score(exam, running.answers), total, answers: running.answers,
    };
    void save(r).then((saved) => result(exam, r, { outOfTime, notSaved: !saved }));
  };

  const submit = async () => {
    const left = exam.questions.filter((q) => !(q.id in running.answers));
    if (left.length) {
      const many = left.length === 1 ? "1 question is" : `${left.length} questions are`;
      if (!await ask(`${many} still blank. Blank answers count as wrong.`, "Go back", "Submit anyway")) {
        if (!finished) document.getElementById(`q-${left[0].id}`)?.scrollIntoView({ block: "center" });
        return;
      }
    }
    finish(false);
  };

  const quit = async () => {
    if (!await ask("Stop this test? Your answers won't be scored or saved.", "Keep going", "Stop test") || finished) return;
    finished = true;
    localStorage.removeItem(KEY);
    void home();
  };

  const question = (q: Question, i: number) => h("fieldset", { className: "card", id: `q-${q.id}` },
    h("legend", {}, h("span", { className: "number" }, `${i + 1}`), q.question),
    q.diagram !== undefined && h("pre", {}, q.diagram),
    ...running.orders[q.id].map((option) => h("label", { className: "option" },
      h("input", {
        type: "radio", name: q.id, checked: running.answers[q.id] === option,
        onchange: () => { running.answers[q.id] = option; keep(); updateCount(); },
      }),
      h("span", {}, q.options[option]))),
  );

  show(
    h("header", { className: "top test" }, h("h1", {}, exam.title), count, time, h("button", { onclick: quit }, "Stop")),
    h("main", {},
      ...exam.questions.map(question),
      h("div", { className: "end" }, h("p", {}, "That's the last question. You can still scroll up and change answers."), h("button", { className: "main", onclick: submit }, "Submit answers")),
    ),
  );
  updateCount();

  const warnings = [5, 1].filter((m) => deadline - Date.now() > m * 60_000);
  const tick = () => {
    const left = deadline - Date.now();
    time.textContent = clock(left);
    time.setAttribute("aria-label", `Time left ${clock(left)}`);
    time.classList.toggle("low", left <= 60_000);
    if (warnings.length && left <= warnings[0] * 60_000) {
      const m = warnings.shift()!;
      announce.textContent = `${m} ${m === 1 ? "minute" : "minutes"} left`;
    }
    if (left <= 0) finish(true);
  };
  timer = window.setInterval(tick, 250);
  tick();
}

async function save(r: Result): Promise<boolean> {
  try {
    return (await fetch("/api/results", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(r) })).ok;
  } catch { return false; }
}

// ---------- The result ----------

function result(exam: Exam, r: Result, note: { outOfTime?: boolean; notSaved?: boolean } = {}) {
  const wrong = exam.questions.filter((q) => !isRight(q, r.answers));
  const right = exam.questions.filter((q) => isRight(q, r.answers));
  const number = (q: Question) => h("span", { className: "number" }, `${exam.questions.indexOf(q) + 1}`);

  const reviewWrong = (q: Question) => {
    const mine = r.answers[q.id];
    return h("article", { className: "card" },
      h("h3", {}, number(q), q.question),
      q.diagram !== undefined && h("pre", {}, q.diagram),
      h("p", { className: "mine" }, h("b", {}, "Your answer: "), mine === undefined ? "left blank" : q.options[mine] ?? "no longer in this test"),
      h("p", { className: "right" }, h("b", {}, "Right answer: "), q.options[q.answer]),
      h("p", {}, q.why),
      h("p", { className: "remember" }, h("b", {}, "Remember: "), q.remember),
    );
  };

  show(
    h("header", { className: "top" }, h("h1", {}, exam.title), h("button", { onclick: () => home() }, "All tests")),
    h("main", {},
      note.outOfTime && h("p", { className: "warning" }, "Time ran out, so your answers were submitted for you."),
      note.notSaved && h("p", { className: "warning" }, "This result could not be saved. Read it now, because it will be gone when you leave this page."),
      h("section", { className: "card score" },
        h("p", { className: "big" }, `${r.score} / ${r.total}`),
        h("p", {}, `${percent(r)}% in ${clock(r.seconds * 1000)}`),
        h("p", { className: "soft" }, when(r.finishedAt)),
        h("table", {},
          h("caption", {}, "Score by topic, weakest first"),
          h("tbody", {}, ...byTopic(exam, r.answers).map((t) => h("tr", {}, h("th", { scope: "row" }, t.topic), h("td", {}, `${t.right} / ${t.total}`))))),
      ),
      wrong.length ? h("h2", {}, "What you got wrong") : h("h2", {}, "Everything right!"),
      ...wrong.map(reviewWrong),
      right.length > 0 && h("details", {},
        h("summary", {}, `What you got right (${right.length})`),
        ...right.map((q) => h("article", { className: "card" }, h("h3", {}, number(q), q.question), h("p", { className: "right" }, q.options[q.answer]), h("p", {}, q.why)))),
      h("div", { className: "end" }, h("button", { className: "main", onclick: () => home() }, "Back to all tests")),
    ),
  );
}

// ---------- Start ----------

/** Picks up a test you were in the middle of, for example after a refresh. */
function unfinished(): [Exam, Running] | undefined {
  try {
    const running = JSON.parse(localStorage.getItem(KEY) ?? "null") as Running | null;
    const exam = EXAMS.find((e) => e.id === running?.examId);
    // If the test file changed in the meantime, the saved answers may no longer fit.
    if (running && exam && !problems(exam).length && exam.questions.every((q) => running.orders[q.id]?.length === q.options.length)) return [exam, running];
  } catch { /* unreadable, so start fresh */ }
  localStorage.removeItem(KEY);
  return undefined;
}

const resume = unfinished();
if (resume) take(...resume);
else void home();
