import type { PDFFont } from 'pdf-lib';
import type { z } from 'zod';

/**
 * Text rules for PDFs drawn with pdf-lib's built-in fonts (Helvetica). Those fonts use WinAnsi
 * encoding: printable ASCII, Latin-1 (accented letters) and a few typographic marks. pdf-lib throws
 * on anything else, so text is checked when it is entered and sanitised again when it is drawn.
 * No server-only import: form schemas use the check too.
 */

/** Characters WinAnsi maps into 0x80-0x9F. */
const WIN_ANSI_EXTRAS = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

function isPrintable(char: string): boolean {
  const code = char.codePointAt(0)!;
  return (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRAS.has(char);
}

/** True when every character of `value` can be printed on a PDF as is. */
export function isPdfText(value: string): boolean {
  for (const char of value.normalize('NFC')) if (!isPrintable(char)) return false;
  return true;
}

export const PDF_TEXT_MESSAGE = 'Use English letters only. This is printed on the warranty card.';

/**
 * Text that is safe to draw: line breaks and tabs become spaces, anything the font cannot print
 * becomes "?". Never throws, whatever is stored in the database.
 */
export function toPdfText(value: string | number | null | undefined): string {
  const text = String(value ?? '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
  let out = '';
  for (const char of text) out += isPrintable(char) ? char : '?';
  return out;
}

type FitOptions = { size: number; minSize: number; maxWidth: number; maxLines: number };

/**
 * Makes `text` fit `maxWidth`: first by shrinking the font down to `minSize`, then by wrapping onto
 * up to `maxLines` lines, cutting the last one with an ellipsis. `text` must already be sanitised.
 */
export function fitText(font: PDFFont, text: string, opts: FitOptions): { lines: string[]; size: number } {
  const width = (value: string, size: number) => font.widthOfTextAtSize(value, size);

  for (let size = opts.size; size >= opts.minSize; size -= 0.5) {
    if (width(text, size) <= opts.maxWidth) return { lines: [text], size };
  }

  const size = opts.minSize;
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    const candidate = current ? `${current} ${word}` : word;
    if (width(candidate, size) <= opts.maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const kept = lines.slice(0, opts.maxLines);
  const truncated = lines.length > opts.maxLines;
  return {
    lines: kept.map((line, i) => {
      const isLast = i === kept.length - 1;
      return width(line, size) > opts.maxWidth || (isLast && truncated) ? ellipsize(line, size) : line;
    }),
    size,
  };

  function ellipsize(line: string, size: number): string {
    let cut = line;
    while (cut && width(`${cut}…`, size) > opts.maxWidth) cut = cut.slice(0, -1);
    return `${cut.trimEnd()}…`;
  }
}

/** For form schemas: a text field that is printed on a PDF must use characters the PDF can print. */
export const pdfText = (schema: z.ZodString) => schema.refine(isPdfText, PDF_TEXT_MESSAGE);
