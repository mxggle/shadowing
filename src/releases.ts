// The CHANGELOG this build was made with, read once, for 新功能 (WhatsNew.tsx) and the card after an update:
// CHANGELOG.md is Chinese, CHANGELOG.en.md its English copy; the interface language picks one.
import changelog from "../CHANGELOG.md?raw";
import changelogEn from "../CHANGELOG.en.md?raw";
import { parseChangelog } from "./lib/changelog";
import { isEnglish } from "./lib/i18n";

const zh = parseChangelog(changelog);
const en = parseChangelog(changelogEn);

/** The released versions, newest first, in the interface language. */
export const releases = () => (isEnglish() ? en : zh);
