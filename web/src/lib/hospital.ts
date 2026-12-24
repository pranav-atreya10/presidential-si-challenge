// Types for the hospital file (spec section 5). Do not change the format
// without both people agreeing.
import sample from "../../../data/sample.json";

export type Rule = {
  id: string;
  from: string;
  to: string;
  ports: [number, number];
  action: "allow" | "block";
};

export type MustWork = { name: string; from: string; to: string; port: number };

export type Hospital = {
  id: string;
  mode: "attack" | "checkup";
  zones: string[];
  rules: Rule[];
  must_work: MustWork[];
  infected: string;
  protect: string[];
};

export const sampleHospital = sample as Hospital;
