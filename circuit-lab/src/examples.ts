import type { Circuit } from "./parts";

/** A circuit file: the circuit, the name shown in the menu and an optional description. */
export interface NamedCircuit extends Circuit { name: string; description?: string }

/** Every file in circuits/examples, keyed by file name. The app never changes these. */
export const EXAMPLES: Record<string, NamedCircuit> = Object.fromEntries(
  Object.entries(import.meta.glob<NamedCircuit>("../circuits/examples/*.json", { eager: true, import: "default" }))
    .map(([path, c]): [string, NamedCircuit] => [path.split("/").pop()!.replace(".json", ""), c])
    .sort(([, a], [, b]) => a.name.localeCompare(b.name, "en", { numeric: true })),
);
/** A fresh copy, so the original stays as it was. */
export const example = (id: string): Circuit => {
  const { parts, wires } = structuredClone(EXAMPLES[id]);
  return { parts, wires };
};
