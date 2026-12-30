# Test Exam

Timed multiple choice tests on what I'm learning in this project. Each result shows the score, what I got wrong and what to remember.

```
npm install
npm run dev
npm test
```

- `tests/`: the tests, one file each. Add a file and it appears in the app.
- `results/`: one file for each finished attempt. Delete a file here to delete that result.
- `src/exam.ts`: what a test is, checking test files, and marking.
- `src/main.ts`: the screens.
- `server/results.ts`: reads and saves `results/`. Saving only works while `npm run dev` is running.
- `unit-tests/`: automated checks of the app and of the test files.

The clock keeps running if the page is refreshed or closed. At 0:00 the answers are submitted automatically.

## Adding a test

Copy `tests/01-electricity.json` to a new name, such as `02-motors.json` (small letters, numbers and dashes). Each question has:

| Field | What it is |
|---|---|
| `id` | A short name, used once per test |
| `topic` | Groups the score by topic |
| `question`, `diagram` | The question, and an optional text drawing |
| `options` | The choices. The app shuffles them, so don't write "all of the above" |
| `answer` | Position of the right option, counting from **0** |
| `why`, `remember` | Shown after submitting |

Run `npm test` afterwards to check the file. For a new version of a test you've already taken, make a new file, so your old results still match their questions.
