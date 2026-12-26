// Hospitals you can pick on the "Try it yourself" page (/try).
// The sample (spec section 5) comes first and is the default. The practice
// hospitals are copies of files from data/practice/ (made by job P4). They
// are practice hospitals only: never the gate set, never the final exam.
import type { Hospital } from "./hospital";
import { sampleHospital } from "./hospital";
import p01 from "@/data/practice/practice-01.json";
import p06 from "@/data/practice/practice-06.json";
import p13 from "@/data/practice/practice-13.json";
import p30 from "@/data/practice/practice-30.json";

export type TryHospital = { hospital: Hospital; title: string };

export const tryHospitals: TryHospital[] = [
  { hospital: sampleHospital, title: "Sample hospital" },
  { hospital: p01 as Hospital, title: "Practice 01" },
  { hospital: p13 as Hospital, title: "Practice 13" },
  { hospital: p30 as Hospital, title: "Practice 30" },
  { hospital: p06 as Hospital, title: "Practice 06" },
];
