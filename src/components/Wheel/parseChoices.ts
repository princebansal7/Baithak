export interface ParsedChoice {
  label: string;
  description?: string;
}

/**
 * One choice per line. Text after the first colon, or after a spaced dash
 * ("Hot Seat - Answer every question"), becomes the description. Same limits
 * as adding or editing a single choice: 60 characters for the name, 140 for the description.
 */
export function parseChoiceLines(text: string): ParsedChoice[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/:\s*|\s+[-–—]\s+/);
      const label = (m ? line.slice(0, m.index) : line).trim().slice(0, 60);
      const description = m ? line.slice(m.index! + m[0].length).trim().slice(0, 140) : '';
      return label ? { label, ...(description ? { description } : {}) } : null;
    })
    .filter((c): c is ParsedChoice => c !== null);
}
