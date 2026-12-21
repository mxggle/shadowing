// Korean for the interface, keyed by the Chinese text the code shows (see src/lib/i18n.ts).
// One file per part of the app, as for English; src/lib/i18n.test.ts checks every key has an entry.
import type { Dict } from "../lib/i18n";
import { app } from "./ko/app";
import { guide } from "./ko/guide";
import { settings } from "./ko/settings";
import { player } from "./ko/player";
import { record } from "./ko/record";
import { library } from "./ko/library";
import { pace } from "./ko/pace";
import { book } from "./ko/book";
import { feedback } from "./ko/feedback";
import { anki } from "./ko/anki";
import { summary } from "./ko/summary";
import { support } from "./ko/support";

export const ko: Dict = { ...app, ...guide, ...settings, ...player, ...record, ...library, ...pace, ...book, ...feedback, ...anki, ...summary, ...support };
