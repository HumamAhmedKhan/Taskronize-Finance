// Turns an ALL-CAPS label ("NET (AFTER FEE)") into sentence case ("Net (after fee)").
// Labels that already use mixed case are returned unchanged. Short acronyms stay upper case.
const ACRONYMS = new Set(['AI', 'ID', 'USD', 'PKR', 'PDF', 'CSV', 'PM', 'URL', 'QA', 'UI', 'API', 'VAT']);

export const labelCase = (label: string): string => {
  if (!label || label !== label.toUpperCase() || !/[A-Z]{2}/.test(label)) return label;
  const lower = label.toLowerCase().replace(/[a-z]+/g, w => (ACRONYMS.has(w.toUpperCase()) ? w.toUpperCase() : w));
  return lower.charAt(0).toUpperCase() + lower.slice(1);
};
