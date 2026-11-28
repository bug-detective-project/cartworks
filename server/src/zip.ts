/**
 * The shop ships by ground inside the contiguous United States. A ZIP code starting with these
 * digits is outside it: Puerto Rico (006 to 009), Hawaii (967 and 968) and Alaska (995 to 999).
 */
const NOT_DELIVERED = /^(00[6-9]|96[78]|99[5-9])/;
const ZIP = /^\d{5}(-\d{4})?$/;

/** What is wrong with a ZIP code for a delivery; undefined when the shop delivers there. */
export function zipProblem(zip: string): string | undefined {
  const code = zip.trim();
  if (!ZIP.test(code)) {
    return 'Enter a 5-digit ZIP code';
  }
  if (NOT_DELIVERED.test(code)) {
    return `We don't deliver to ZIP code ${code} yet. Check the code or use another address.`;
  }
  return undefined;
}
