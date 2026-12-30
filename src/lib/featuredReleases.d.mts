export function featuredReleases<T extends { version: string }>(releases: T[]): T[];
export function updateNotes(markdown: string, version: string): string;
