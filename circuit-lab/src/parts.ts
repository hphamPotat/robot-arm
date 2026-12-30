/** Every part on the shelf: its pins, adjustable value and plain-language notes. */

export type PartType =
  | "battery9" | "batteryAA" | "supply" | "board" | "ground"
  | "resistor" | "pot" | "capacitor" | "diode"
  | "switch" | "button" | "fuse"
  | "led" | "ledYellow" | "ledGreen" | "ledBlue" | "lamp" | "motor" | "servo" | "buzzer"
  | "voltmeter" | "ammeter" | "junction";

export interface Part {
  id: string;
  type: PartType;
  /** Position in grid squares. */
  x: number;
  y: number;
  /** Quarter turns clockwise. */
  rot: number;
  /** Meaning depends on the part: volts, ohms, µF, amps or percent. */
  value: number;
  closed?: boolean;
  broken?: boolean;
}

export interface PinRef { part: string; pin: number }
export interface Wire { id: string; a: PinRef; b: PinRef; broken?: boolean }
export interface Circuit { parts: Part[]; wires: Wire[] }

export interface ValueSpec {
  label: string; unit: string; min: number; max: number; step: number; presets?: number[];
}

export interface PartSpec {
  name: string;
  group: "Power" | "Basics" | "Control" | "Things that do something" | "Measuring";
  pins: { name: string; x: number; y: number }[];
  /** Half width and half height of the drawing, in grid squares. */
  half: [number, number];
  value: number;
  edit?: ValueSpec;
  about: string;
  limit: string;
}

const two = (a: string, b: string) => [{ name: a, x: -2, y: 0 }, { name: b, x: 2, y: 0 }];

/** Volts each LED uses up at 20 mA. Typical values for modern bright LEDs. The plain "led" is the red one. */
export const LED_VOLTS: Partial<Record<PartType, number>> = { led: 2, ledYellow: 2.1, ledGreen: 3, ledBlue: 3.2 };
const led = (name: string, type: PartType, about: string): PartSpec => ({
  name, group: "Things that do something", pins: two("+", "−"), half: [1, 1], value: 0,
  about: `A light that only works one way round. It uses up about ${LED_VOLTS[type]} V. ${about}`,
  limit: "Pops above 0.03 A.",
});

export const PARTS: Record<PartType, PartSpec> = {
  battery9: {
    name: "9V battery", group: "Power", pins: two("+", "−"), half: [1.5, 1], value: 9,
    about: "Pushes current out of + and takes it back at −. Volts are the size of the push.",
    limit: "Overheats above about 2 A, so never join + straight to −.",
  },
  batteryAA: {
    name: "AA battery", group: "Power", pins: two("+", "−"), half: [1.5, 0.7], value: 1.5,
    about: "A gentle 1.5 V. Put several end to end (+ to −) and their volts add up.",
    limit: "Overheats above about 3 A.",
  },
  supply: {
    name: "Power supply", group: "Power", pins: two("+", "−"), half: [1.6, 1.1], value: 5,
    edit: { label: "Voltage", unit: "V", min: 0, max: 30, step: 0.5, presets: [3, 5, 9, 12] },
    about: "A plug-in supply with adjustable volts. The amps are decided by what you connect.",
    limit: "Can deliver up to 4 A.",
  },
  board: {
    name: "Arduino board", group: "Power",
    pins: [{ name: "5V", x: 3, y: -1 }, { name: "GND", x: 3, y: 0 }, { name: "~9", x: 3, y: 1 }],
    half: [3, 1.8], value: 5,
    about: "A small USB-powered computer. 5V and GND give power. Pin ~9 sends a servo its instructions.",
    limit: "USB allows about 0.5 A in total. Pin ~9 can only give 0.04 A.",
  },
  ground: {
    name: "Ground", group: "Power", pins: [{ name: "GND", x: 0, y: 0 }], half: [0.8, 1], value: 0,
    about: "The shared zero-volt point. All ground symbols are joined together, even without a wire between them.",
    limit: "No limit.",
  },
  resistor: {
    name: "Resistor", group: "Basics", pins: two("1", "2"), half: [1.4, 0.6], value: 330,
    edit: { label: "Resistance", unit: "Ω", min: 1, max: 1_000_000, step: 1, presets: [100, 220, 330, 1000, 10000] },
    about: "Holds current back. Amps = volts ÷ ohms, so more ohms means less current.",
    limit: "Burns above 0.25 W of heat.",
  },
  pot: {
    name: "Potentiometer", group: "Basics",
    pins: [{ name: "1", x: -2, y: 0 }, { name: "2", x: 2, y: 0 }, { name: "Wiper", x: 0, y: 2 }],
    half: [1.4, 1.2], value: 50,
    edit: { label: "Knob position", unit: "%", min: 0, max: 100, step: 1 },
    about: "A 10 kΩ resistor with a knob. The middle pin slides along it. Servos use one to sense their angle.",
    limit: "Burns above 0.25 W of heat.",
  },
  capacitor: {
    name: "Capacitor", group: "Basics", pins: two("+", "−"), half: [0.8, 0.9], value: 1000,
    edit: { label: "Capacitance", unit: "µF", min: 1, max: 10000, step: 1, presets: [10, 100, 470, 1000] },
    about: "Stores a little charge and gives it back. Smooths out dips when motors start.",
    limit: "16 V at most, and it pops if connected backwards.",
  },
  diode: {
    name: "Diode", group: "Basics", pins: two("+", "−"), half: [1, 0.7], value: 0,
    about: "A one-way valve for current. It flows from + to the side with the stripe.",
    limit: "Burns above 1 A.",
  },
  switch: {
    name: "Switch", group: "Control", pins: two("1", "2"), half: [1.3, 0.8], value: 0,
    about: "Opens or closes the loop. Click it to flip it, even while the power is on.",
    limit: "Burns above 6 A.",
  },
  button: {
    name: "Push button", group: "Control", pins: two("1", "2"), half: [1.3, 0.9], value: 0,
    about: "Only connects while you hold it down.",
    limit: "Burns above 6 A.",
  },
  fuse: {
    name: "Fuse", group: "Control", pins: two("1", "2"), half: [1.3, 0.6], value: 0.5,
    edit: { label: "Rating", unit: "A", min: 0.05, max: 5, step: 0.05, presets: [0.1, 0.5, 1, 2] },
    about: "A sacrificial link. It melts on purpose when too much current flows, protecting everything else.",
    limit: "Melts just above its rating.",
  },
  led: led("Red LED", "led", "It barely limits its own current, so it needs a resistor."),
  ledYellow: led("Yellow LED", "ledYellow", "It barely limits its own current, so it needs a resistor."),
  ledGreen: led("Green LED", "ledGreen", "Some older green ones use only about 2 V, so check the datasheet of a real one. It needs a resistor."),
  ledBlue: led("Blue LED", "ledBlue", "Blue light takes more energy to make than red, so it needs more volts. It still needs a resistor."),
  lamp: {
    name: "Light bulb", group: "Things that do something", pins: two("1", "2"), half: [1, 1], value: 0,
    about: "A 9 V bulb with a 60 Ω filament. It works either way round.",
    limit: "The filament breaks above 12 V.",
  },
  motor: {
    name: "DC motor", group: "Things that do something", pins: two("+", "−"), half: [1.1, 1.1], value: 0,
    about: "Spins faster with more volts. Swap the two wires and it spins backwards.",
    limit: "Burns out above 12 V.",
  },
  servo: {
    name: "Servo motor", group: "Things that do something",
    pins: [{ name: "Ground (brown)", x: -3, y: -1 }, { name: "Power (red)", x: -3, y: 0 }, { name: "Signal (orange)", x: -3, y: 1 }],
    half: [2.6, 1.6], value: 20,
    edit: { label: "Weight it is lifting", unit: "%", min: 0, max: 100, step: 5 },
    about: "Motor, gears and position sensor in one box. It needs power, ground and a signal from pin ~9.",
    limit: "Needs 4.5 to 6 V. Burns above 7 V or if red and brown are swapped. More than 7 V on the signal wire damages it.",
  },
  buzzer: {
    name: "Buzzer", group: "Things that do something", pins: two("+", "−"), half: [1, 1], value: 0,
    about: "Beeps from about 3 V. It has a + side.",
    limit: "Breaks above 15 V.",
  },
  voltmeter: {
    name: "Voltmeter", group: "Measuring", pins: two("+", "−"), half: [1.2, 1.2], value: 0,
    about: "Measures the push between two points. Connect it alongside a part, not in the loop.",
    limit: "Almost no current flows through it, so it is safe across a battery.",
  },
  ammeter: {
    name: "Ammeter", group: "Measuring", pins: two("+", "−"), half: [1.2, 1.2], value: 0,
    about: "Measures flow. It must be part of the loop, so the current passes through it.",
    limit: "It acts like plain wire. Straight across a battery it is a short circuit.",
  },
  junction: {
    name: "Joining point", group: "Basics", pins: [{ name: "Join", x: 0, y: 0 }], half: [0.4, 0.4], value: 0,
    about: "A dot where wires meet or turn a corner. Hold Shift and drag to move it.",
    limit: "No limit.",
  },
};

export function pinPosition(part: Part, pin: number): { x: number; y: number } {
  let { x, y } = PARTS[part.type].pins[pin];
  for (let i = 0; i < ((part.rot % 4) + 4) % 4; i++) [x, y] = [-y, x];
  return { x: part.x + x, y: part.y + y };
}

export function format(value: number, unit: string): string {
  const a = Math.abs(value);
  const show = (n: number) => String(Number(n.toPrecision(3)));
  if (unit === "%" || unit === "µF") return `${show(value)} ${unit}`;
  if (a < 5e-7) return `0 ${unit}`;
  if (a >= 1e6) return `${show(value / 1e6)} M${unit}`;
  if (a >= 1e3) return `${show(value / 1e3)} k${unit}`;
  if (a < 1e-3) return `${show(value * 1e6)} µ${unit}`;
  if (a < 1) return `${show(value * 1e3)} m${unit}`;
  return `${show(value)} ${unit}`;
}
