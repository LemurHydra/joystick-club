/* The catalogue: every cabinet the library ships */

import { BASE } from "./catalogue/base.js";
import { EXTRA } from "./catalogue/extra.js";
import { THIRD } from "./catalogue/third.js";
import { FOURTH } from "./catalogue/fourth.js";
import { FIFTH } from "./catalogue/fifth.js";
import { SIXTH } from "./catalogue/sixth.js";

export const GAMES = [...BASE, ...EXTRA, ...THIRD, ...FOURTH, ...FIFTH, ...SIXTH];
