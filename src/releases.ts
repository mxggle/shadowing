// The CHANGELOG this build was made with, read once, for 新功能 (WhatsNew.tsx) and the card after an update:
// CHANGELOG.md is Chinese, CHANGELOG.en.md its English copy; Chinese (either script) reads the first, the other languages the English.
import changelog from "../CHANGELOG.md?raw";
import changelogEn from "../CHANGELOG.en.md?raw";
import { parseChangelog } from "./lib/changelog";
import { readsChinese } from "./lib/i18n";

export const LIBRARY_RELEASE = "0.35.0";

const zh = parseChangelog(changelog);
const en = parseChangelog(changelogEn);

/** The released versions, newest first, in the interface language. */
export const releases = () => (readsChinese() ? zh : en);
