import { en } from "./en";

/** Every language has exactly the shape of the English strings. */
export type Strings = typeof en;

/** All user-facing text. English is the only language so far. */
export const strings: Strings = en;
