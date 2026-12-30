# Circuit Lab

A drag-and-drop circuit simulator for learning how electricity behaves. Mistakes explode on screen, and the app explains why.

```
npm install
npm run dev
npm test
```

Left-drag on empty mat to select parts with a box, then drag, copy (Ctrl+C), paste (Ctrl+V) or delete them together. Right-drag on empty mat to move around.

- `src/parts.ts`: every part, its pins, limits and description. Add new parts here first.
- `src/simulator.ts`: the circuit math (nodal analysis), overheating and the explanations.
- `src/draw.ts`: part drawings and wire routing.
- `src/group.ts`: what a selection box holds, and copying and pasting groups.
- `src/effects.ts`: explosions, smoke and sound.
- `src/notes.ts`: sticky notes. They are not saved, and opening another circuit clears them.
- `src/picture.ts`: Save picture, which downloads the circuit and its notes as a PNG.
- `src/resize.ts`: dragging the side panels wider or narrower.
- `src/richtext.ts`: bold, italic and bullet points in descriptions, stored as `**bold**`, `*italic*` and `- ` lines.
- `src/main.ts`: the interface.
- `src/examples.ts`: loads the examples.
- `circuits/examples/`: the example circuits, which the app never changes. Add one by adding a file named like the others.
- `circuits/custom/`: circuits made with Add New. Delete a file here to delete that circuit.
- `server/circuits.js`: reads and saves `circuits/custom`. Saving only works while `npm run dev` is running.

The numbers are simplified teaching values, not datasheet values. Motors, servos and bulbs are treated as plain resistances.
Check the datasheet before wiring real parts.
