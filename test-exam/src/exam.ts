/** What a test is, how it is checked and how it is marked. No page code in here. */

export interface Question {
  id: string;
  topic: string;
  question: string;
  /** Optional text drawing of the circuit. */
  diagram?: string;
  options: string[];
  /** Position of the right option, counting from 0. The app shuffles the options on screen. */
  answer: number;
  why: string;
  remember: string;
}
export interface Exam { id: string; title: string; description: string; minutes: number; questions: Question[] }

/** Chosen option for each question id. A question you skipped is missing. */
export type Answers = Record<string, number>;

/** One finished attempt, saved as a file in results/. */
export interface Result {
  examId: string;
  finishedAt: string;
  seconds: number;
  score: number;
  total: number;
  answers: Answers;
}

/** Lists everything wrong with a test file, so a typing mistake is easy to find. */
export function problems(exam: Exam): string[] {
  const found: string[] = [];
  const text = (v: unknown) => typeof v === "string" && v.trim() !== "";
  if (!text(exam.title)) found.push("needs a title");
  if (!text(exam.description)) found.push("needs a description");
  if (!(exam.minutes > 0)) found.push("needs minutes above 0");
  if (!Array.isArray(exam.questions) || !exam.questions.length) return [...found, "needs questions"];
  const ids = new Set<string>();
  exam.questions.forEach((q, i) => {
    const name = `question ${i + 1} (${q.id})`;
    if (ids.has(q.id)) found.push(`${name}: this id is used twice`);
    ids.add(q.id);
    for (const key of ["id", "topic", "question", "why", "remember"] as const) if (!text(q[key])) found.push(`${name}: needs ${key}`);
    if (!Array.isArray(q.options) || q.options.length < 2 || !q.options.every(text)) found.push(`${name}: needs at least 2 options`);
    else {
      if (new Set(q.options).size !== q.options.length) found.push(`${name}: two options are the same`);
      if (!Number.isInteger(q.answer) || !q.options[q.answer]) found.push(`${name}: answer must be the position of an option, from 0`);
    }
  });
  return found;
}

/** A stage's name, from its folder: "stage-1-electricity" becomes "Stage 1: Electricity". */
export function stageTitle(folder: string): string {
  const [, number, name] = folder.match(/^stage-(\d+)-(.+)$/) ?? [];
  if (!name) return folder;
  const words = name.replaceAll("-", " ");
  return `Stage ${number}: ${words[0].toUpperCase()}${words.slice(1)}`;
}

export const isRight = (q: Question, answers: Answers) => answers[q.id] === q.answer;
export const score = (exam: Exam, answers: Answers) => exam.questions.filter((q) => isRight(q, answers)).length;

export function byTopic(exam: Exam, answers: Answers): { topic: string; right: number; total: number }[] {
  const topics = new Map<string, { topic: string; right: number; total: number }>();
  for (const q of exam.questions) {
    const t = topics.get(q.topic) ?? { topic: q.topic, right: 0, total: 0 };
    t.total++;
    if (isRight(q, answers)) t.right++;
    topics.set(q.topic, t);
  }
  return [...topics.values()].sort((a, b) => a.right / a.total - b.right / b.total);
}

/** The numbers 0 to n-1 in a random order. */
export function shuffled(n: number, random = Math.random): number[] {
  const list = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
