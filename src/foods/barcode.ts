/**
 * Reads an EAN-13, EAN-8 or UPC-A number typed by hand. Returns it the way the
 * food list and the scanner write it: EAN-8 as 8 digits, UPC-A as its EAN-13
 * form with a leading zero. Returns null if the length or the check digit is wrong.
 *
 * UPC-E also has 8 digits, and half of those codes are valid EAN-8 codes too. Only
 * the scanner can tell them apart, so a typed 8-digit number is always EAN-8.
 */
export function parseBarcode(text: string): string | null {
  const digits = text.replace(/[\s-]/g, "");
  if (!/^(\d{8}|\d{12,13})$/.test(digits)) return null;
  const code = digits.length === 12 ? `0${digits}` : digits;
  return hasValidCheckDigit(code) ? code : null;
}

function hasValidCheckDigit(code: string): boolean {
  const sum = [...code].reverse().reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0);
  return sum % 10 === 0;
}
