export interface RustString {
  zh: string;
  en: string;
  file: string;
}
export function rustStrings(src: string, file?: string): RustString[];
export function rustSlots(template: string): string[];
