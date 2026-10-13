/**
 * Shared presentation formatting utilities.
 */

export function stripDemo(name: string | null | undefined): string {
  if (!name) return '';
  return name.replace(/\s*\(\s*demo\s*\)/gi, '').trim();
}
