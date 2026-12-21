// Japanese for the interface, keyed by the Chinese text the code shows (see src/lib/i18n.ts).
// One file per part of the app, as for English; src/lib/i18n.test.ts checks every key has an entry.
import type { Dict } from "../lib/i18n";
import { app } from "./ja/app";
import { guide } from "./ja/guide";
import { settings } from "./ja/settings";
import { player } from "./ja/player";
import { record } from "./ja/record";
import { library } from "./ja/library";
import { pace } from "./ja/pace";
import { book } from "./ja/book";
import { feedback } from "./ja/feedback";
import { anki } from "./ja/anki";
import { summary } from "./ja/summary";
import { support } from "./ja/support";

export const ja: Dict = { ...app, ...guide, ...settings, ...player, ...record, ...library, ...pace, ...book, ...feedback, ...anki, ...summary, ...support };
