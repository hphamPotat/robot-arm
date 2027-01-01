# Robot arm project

Claude: this file is the background for every conversation here. Use it instead of asking me to explain again.
When a stage is finished, a decision changes or a folder is added, update this file in the same session.

## Goal

Build an SO-101 desktop robot arm (open source, 5 joints plus a gripper) and properly understand every part of it:
volts, amps and watts, motors and gears, degrees of freedom, why each part connects where it does, and the movement math.
The learning matters more than finishing quickly. I also want to document the process and may publish an article about it.

The idea started with an Instagram reel that builds up a robot arm one problem at a time:
https://www.instagram.com/reel/DhSk7GUAUOd/

## About me

- I built a basic cardboard robot before (head and arms moved by servos, Arduino-style board), with help from AI.
- I'm a beginner in electronics. Explain in plain language, say why, and define new terms.
- Give prices in CAD and check that sellers ship to Canada.

## Where things stand

Last updated: 2027-01-01

- **Current stage: 1 (electricity).** The Circuit Lab part is done. No measurements on real parts yet.
- `ROADMAP.md` has the checklist and target dates for every stage. Tick items off there as I finish them.
- I don't have the cardboard robot or its parts with me, so I'm practising with circuits in Circuit Lab.
- Still unknown: the model of my servos, and which board and shield I have. Ask me for a close-up photo once I have them.
- `test-exam/` has a 15-minute test on stage 1's electricity, and one test per topic: 1, 6 and 7 of 10 are written (list in `ROADMAP.md`). My scores are in `test-exam/results/`: read them to see what to review with me.
- I am also working through eight electronics areas from a typical mechatronics program (checklist in `ROADMAP.md`). Started with area 1, Kirchhoff's laws.
- I ordered an ELEGOO UNO R3 Super Starter Kit ($60 CAD), due about 2027-01-04. It is for learning and is not part of the arm. It has no multimeter, and probably no capacitors.
- **Next step:** choose a multimeter, ideally to arrive with the kit, for the first real measurements.

## Learning plan

Roughly 3-4 months at 4-6 hours a week.

| Stage | Learn | Do | Buy |
|---|---|---|---|
| 1. Electricity | Volts, amps, watts, shared ground | Draw and measure the cardboard robot's circuit | Multimeter, maybe a USB power meter |
| 2. Motors and gears | Torque, speed, gear ratios, feedback | Test one real SO-101 motor | 1 motor, control board, power supply |
| 3. Joints and links | Degrees of freedom, leverage | Build a two-joint cardboard arm | Nothing |
| 4. Movement math | Joint angles to hand position, and the reverse | Write it in Python and test on the cardboard arm | Nothing |
| 5. The real build | Tolerances, assembly, calibration | Print the frame, build one joint at a time | 5 more motors, printing |
| 6. Make it useful | Smooth motion, repeatability | Pick up an object 20 times and record the success rate | Nothing |

## Decisions already made

- **Separate parts for the arm, not an arm kit**, because I want to learn from choosing each one.
- **Buy in stages.** One motor first, and the other five only after it works.
- **One arm (the follower).** A second "leader" arm can come later.
- **7.4V motors:** six Feetech STS3215, 1/345 gear (C001), with a 5V 4A supply and a Waveshare bus servo board, as in the official parts list.
  Never connect a 12V supply to 7.4V motors.
- **3D printing:** a local library makerspace (about $0.10 per gram, short training needed first).
- Prices were looked up in December 2026. Check them again before buying.

Official design, parts list and print files: https://github.com/TheRobotStudio/SO-ARM100
Assembly guide: https://huggingface.co/docs/lerobot/so101

## Folders

| Path | Purpose |
|---|---|
| `CLAUDE.md` | This file: goal, plan, decisions and progress |
| `ROADMAP.md` | Checklist, target dates and "done when" for each stage |
| `circuit-lab/` | TypeScript web app for practising circuits. Drag in parts, wire them, turn on the power, and mistakes "blow up" on screen with an explanation |
| `circuit-lab/src/` | The app's code. `parts.ts` defines the parts, `simulator.ts` does the circuit math, `draw.ts` draws parts and wires, `group.ts` does box selection and copying groups, `effects.ts` does explosions and sound, `notes.ts` does sticky notes (not saved with the circuit), `picture.ts` downloads the circuit and its notes as a PNG, `resize.ts` makes the side panels resizable, `richtext.ts` does bold, italic and bullets in descriptions, `main.ts` runs the interface, `examples.ts` loads the example circuits |
| `circuit-lab/circuits/` | Saved circuits, one file each. `examples/` holds the numbered, read-only examples (Ex1, Ex2...). `custom/` holds the ones I make with Add New and Save. Each has a name and an optional description, shown and edited under Details |
| `circuit-lab/server/` | Lets the app save circuits as files while it is running |
| `circuit-lab/tests/` | Automated tests for the circuit math, wire drawing, copying groups and saving circuits |
| `circuit-lab/sounds/` | Computer-generated electricity sounds (mains hum and electric arc). Not used by the app yet |
| `circuit-lab/docs/`, `test-exam/docs/` | Pictures of each app for its README. Retake them when the app looks different |
| `test-exam/` | TypeScript web app for timed multiple choice tests on any part of this project. Shows the score, what I got wrong and what to remember |
| `test-exam/tests/` | The tests, one folder per stage (`stage-1-electricity/`) and one JSON file each. `01-electricity.json` is the general test for stage 1, and `topic-NN-...json` covers one topic: 20 questions in 15 minutes, half theory and half calculations. `test-exam/README.md` explains how to add one. Use new numbers and situations, not ones from our chats |
| `test-exam/results/` | One file for each finished attempt |
| `notes/` | My learning notes, one file per topic. Claude writes the questions, I write the answers |
| `.claude/` | Settings for Claude (only on my computer, not in git): how to start Circuit Lab and Test Exam in the Browser pane, and `skills/teach/`, which adds this project's teaching details to my personal `understand-me` skill |

Run these from this folder:

```
npm --prefix circuit-lab run dev         start the app
npm --prefix circuit-lab test            run the tests
npm --prefix circuit-lab run typecheck   check the types
npm --prefix test-exam run dev           start the tests app (same test and typecheck commands too)
```

Circuit Lab's limits are simplified for teaching. Use real datasheets for anything about real parts.

## How to help me

- **Use the `teach` skill** (and my personal `understand-me` skill, if it is installed) whenever you explain something, check my understanding or my answers, or make me a visual or an exercise.
- Teach, don't just hand over answers. Let me predict a result before an experiment, then check it.
- Show things that move or change with an animation or drawing the first time, without waiting for me to ask.
- Say where every number comes from, and give me a way to check it myself.
- Ask at most one question at the end of a reply. Put practice in a proper numbered exercise instead.
- Before I touch real electronics, go over safety: unplug before rewiring, never short red to brown,
  and never put a multimeter in amps mode across a power source.
- After a session, help me write notes: what I expected, what happened, what I got wrong, and what I still want to know.
  Keep the failures, because they are the best part of the article.
- Be open in anything published about where AI helped, and check key facts against datasheets or my own measurements.
