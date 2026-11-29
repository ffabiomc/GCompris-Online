// SPDX-License-Identifier: GPL-3.0-or-later
// Pure logic of upstream src/activities/multiple_choice_questions: levels of
// questions with one or several right answers, optional feedback texts and
// shuffling. Upstream gets its questions from a teacher's server; its
// resource/1/Data.qml is a sample dataset, used here as the default.

export interface Question {
  question: string;
  answers: string[];
  correctAnswers: string[];
  mode: "oneAnswer" | "multipleAnswers";
  shuffleAnswers?: boolean;
  correctAnswerText?: string;
  wrongAnswerText?: string;
}
export interface QuizLevel {
  shuffle?: boolean;
  subLevels: Question[];
}

export const SAMPLE: QuizLevel[] = [
  {
    shuffle: true,
    subLevels: [
      {
        shuffleAnswers: true,
        question: "What is the first number?",
        answers: ["1", "2", "cat"],
        correctAnswers: ["1"],
        correctAnswerText: "Yes, 1 is the first number",
        wrongAnswerText: "The first number is the one that starts",
        mode: "oneAnswer",
      },
      {
        shuffleAnswers: false,
        question: "What is a color?",
        answers: ["yellow", "12", "cat"],
        correctAnswers: ["yellow"],
        correctAnswerText: "Yellow is a color.",
        wrongAnswerText: "There is a color, an animal and a number in the answers, select the correct one",
        mode: "oneAnswer",
      },
    ],
  },
  {
    shuffle: false,
    subLevels: [
      {
        shuffleAnswers: true,
        question: "What are the first two numbers?",
        answers: ["1", "2", "cat"],
        correctAnswers: ["1", "2"],
        correctAnswerText: "Yes, there are two correct answers!",
        wrongAnswerText: "Cat is not an answer",
        mode: "multipleAnswers",
      },
      {
        shuffleAnswers: true,
        question: "What are animals?",
        answers: ["1", "2", "cat"],
        correctAnswers: ["cat"],
        correctAnswerText: "Yes, cat is an animal!",
        wrongAnswerText: "Numbers are not animals",
        mode: "multipleAnswers",
      },
    ],
  },
  {
    shuffle: false,
    subLevels: [{ shuffleAnswers: false, question: "Answers always in order, select the first one", answers: ["1", "2", "cat"], correctAnswers: ["1"], mode: "oneAnswer" }],
  },
];

/** Checks a dataset read from a file (upstream's Data.qml "data" array, as JSON). */
export function parseDataset(json: unknown): QuizLevel[] {
  const data = Array.isArray(json) ? json : (json as { data?: unknown })?.data;
  if (!Array.isArray(data) || !data.length) throw new Error("no levels");
  return data.map((l) => {
    const subs = (l as QuizLevel).subLevels;
    if (!Array.isArray(subs) || !subs.length) throw new Error("no questions");
    return {
      shuffle: Boolean((l as QuizLevel).shuffle),
      subLevels: subs.map((q) => {
        if (typeof q.question !== "string" || !Array.isArray(q.answers) || !Array.isArray(q.correctAnswers)) throw new Error("bad question");
        return { ...q, answers: q.answers.map(String), correctAnswers: q.correctAnswers.map(String), mode: q.mode === "multipleAnswers" ? "multipleAnswers" : "oneAnswer" };
      }),
    };
  });
}

/** checkResult: one answer must be a right one; several must match exactly. */
export function isRight(q: Question, answers: string[], checked: boolean[]): boolean {
  if (q.mode === "oneAnswer") {
    const i = checked.indexOf(true);
    return i >= 0 && q.correctAnswers.includes(answers[i]);
  }
  return answers.every((a, i) => checked[i] === q.correctAnswers.includes(a));
}
