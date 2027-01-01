# Test Exam

Timed multiple choice tests on what I'm learning in this project. Each result shows the score, what I got wrong and what to remember.

![The list of tests, grouped by stage, with past results under the general test](docs/tests.png)

*Tests are grouped by stage: one general test, then one for each topic.*

![A question with a text drawing of a circuit, four options and the time left](docs/question.png)

*A question during a test, with the clock at the top.*

![A result with the score for each topic, and a wrong answer with its explanation](docs/result.png)

*After submitting: the score by topic, and why each wrong answer was wrong.*

```
npm install
npm run dev
npm test
```

- `tests/`: a folder for each stage, such as `stage-1-electricity/`, with one file per test. Add a file or a stage folder and it appears in the app.
- `results/`: one file for each finished attempt. Delete a file here to delete that result.
- `src/exam.ts`: what a test is, checking test files, and marking.
- `src/main.ts`: the screens.
- `server/results.ts`: reads and saves `results/`. Saving only works while `npm run dev` is running.
- `docs/`: the pictures in this README.
- `unit-tests/`: automated checks of the app and of the test files.

The clock keeps running if the page is refreshed or closed. At 0:00 the answers are submitted automatically.

## Adding a test

Copy `tests/stage-1-electricity/01-electricity.json` into the right stage folder under a new name, such as `tests/stage-2-motors-and-gears/02-motors.json` (small letters, numbers and dashes). Never use the same file name twice, even in different stages, because results are matched by it. Each question has:

| Field | What it is |
|---|---|
| `id` | A short name, used once per test |
| `topic` | Groups the score. Topic tests use `Theory` and `Calculations` |
| `question`, `diagram` | The question, and an optional text drawing |
| `options` | The choices. The app shuffles them, so don't write "all of the above" |
| `answer` | Position of the right option, counting from **0** |
| `why`, `remember` | Shown after submitting |

A stage's general test comes first in the app. Tests on one topic are listed below it and are named `topic-NN-name.json`, with 10 theory and 10 calculation questions in 15 minutes. `npm test` works out their calculations again, so add the formulas to `unit-tests/exam.test.ts`.

Run `npm test` afterwards to check the file. For a new version of a test you've already taken, make a new file, so your old results still match their questions.
