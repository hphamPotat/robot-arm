# Circuit Lab

A drag-and-drop circuit simulator for learning how electricity behaves. Mistakes explode on screen, and the app explains why.

```
npm install
npm run dev
npm test
```

- `src/parts.ts`: every part, its pins, limits and description. Add new parts here first.
- `src/simulator.ts`: the circuit math (nodal analysis), overheating and the explanations.
- `src/draw.ts`: part drawings and wire routing.
- `src/effects.ts`: explosions, smoke and sound.
- `src/notes.ts`: sticky notes. They are not saved, and opening another circuit clears them.
- `src/picture.ts`: Save picture, which downloads the circuit and its notes as a PNG.
- `src/main.ts`: the interface.
- `src/examples.ts`: loads the examples.
- `circuits/examples/`: the example circuits, which the app never changes. Add one by adding a file named like the others.
- `circuits/custom/`: circuits made with Add New. Delete a file here to delete that circuit.
- `server/circuits.js`: reads and saves `circuits/custom`. Saving only works while `npm run dev` is running.

The numbers are simplified teaching values, not datasheet values. Motors, servos and bulbs are treated as plain resistances.
Check the datasheet before wiring real parts.
