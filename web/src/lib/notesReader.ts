// P5 (E9): loads the notes reader's SAVED output files for the dashboard.
//
// The website cannot run the AI. It only shows what data/notes_reader/
// read_notes.py saved. Each file says which model made it ("model") and how
// ("source": "ollama" for a real local model run, anything else is test data).
//
// To show a new run: run read_notes.py again (see data/notes_reader/README.md)
// and rebuild the site. The files are checked here, so a broken file fails
// the build with a clear error.
import mainFile from "../../../data/notes_reader/examples/sample-notes.suggested.json";
import trickyFile from "../../../data/notes_reader/examples/sample-notes-tricky.suggested.json";
import type { Hospital, MustWork } from "./hospital";
import { sampleHospital } from "./hospital";

export type Rejected = { item: unknown; reasons: string[] };

export type NotesExample = {
  id: string;
  title: string;
  about: string;
  model: string;
  isReal: boolean; // true only for a real local model run
  madeAt: string;
  seconds: number;
  notesFile: string;
  notesText: string;
  items: MustWork[];
  rejected: Rejected[];
  rawReply: string;
};

class NotesFileError extends Error {
  constructor(file: string, problem: string) {
    super(`Notes reader file is broken: ${file} ${problem}`);
    this.name = "NotesFileError";
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function parse(raw: unknown, file: string, hospital: Hospital, id: string, title: string, about: string): NotesExample {
  if (!isObj(raw)) throw new NotesFileError(file, "is not an object");
  if (raw.confirmed !== false) throw new NotesFileError(file, "must say confirmed: false (a person confirms on the page)");
  for (const key of ["model", "notes_text", "notes_file", "made_at", "raw_reply"] as const) {
    if (typeof raw[key] !== "string") throw new NotesFileError(file, `${key} must be text`);
  }
  if (!Array.isArray(raw.items) || !Array.isArray(raw.rejected))
    throw new NotesFileError(file, "items and rejected must be lists");

  // The reader's validator already checked these. Check again so the page
  // never shows an item the validator would refuse.
  const zones = new Set(hospital.zones);
  const items = raw.items.map((it: unknown, i: number): MustWork => {
    const ok =
      isObj(it) &&
      typeof it.name === "string" &&
      typeof it.from === "string" &&
      typeof it.to === "string" &&
      zones.has(it.from) &&
      zones.has(it.to) &&
      it.from !== it.to &&
      Number.isInteger(it.port) &&
      (it.port as number) >= 1 &&
      (it.port as number) <= 65535;
    if (!ok) throw new NotesFileError(file, `items[${i}] does not pass the validator`);
    return { name: it.name as string, from: it.from as string, to: it.to as string, port: it.port as number };
  });
  const rejected = raw.rejected.map((r: unknown, i: number): Rejected => {
    if (!isObj(r) || !Array.isArray(r.reasons) || !r.reasons.every((x) => typeof x === "string"))
      throw new NotesFileError(file, `rejected[${i}] needs a list of reasons`);
    return { item: r.item, reasons: r.reasons as string[] };
  });

  return {
    id,
    title,
    about,
    model: raw.model as string,
    isReal: raw.source === "ollama" && !(raw.model as string).startsWith("TEST"),
    madeAt: raw.made_at as string,
    seconds: typeof raw.seconds === "number" ? raw.seconds : 0,
    notesFile: raw.notes_file as string,
    notesText: (raw.notes_text as string).trim(),
    items,
    rejected,
    rawReply: raw.raw_reply as string,
  };
}

export const notesExamples: NotesExample[] = [
  parse(
    mainFile,
    "sample-notes.suggested.json",
    sampleHospital,
    "main",
    "Main notes",
    "A nurse manager's notes for the sample hospital.",
  ),
  parse(
    trickyFile,
    "sample-notes-tricky.suggested.json",
    sampleHospital,
    "tricky",
    "Tricky notes",
    "Same hospital. The notes also mention a pharmacy robot, which is not a zone in this hospital, and repeat one item.",
  ),
];

/** Same from, to and port. Names can be worded differently. */
export const sameConnection = (a: MustWork, b: MustWork) =>
  a.from === b.from && a.to === b.to && a.port === b.port;
