// The six-character codes that set up a kitchen screen. Crockford Base32, which has no I, L, O or U.

/** As the server compares it: a person may type it in lower case, with a dash, or with a letter for a digit. */
export function normalizePairingCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[\s-]+/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
}

/** As it is shown: "ABC-123". */
export function formatPairingCode(code: string): string {
  const clean = normalizePairingCode(code);
  return clean.length === 6 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean;
}

/** What a tablet's QR code holds: the page where a signed-in parent approves it. */
export function screenApprovalUrl(origin: string, code: string): string {
  return `${origin}/pair/approve?code=${code}`;
}

/** The code in a scanned approval address or in what someone typed, or null if it has none. */
export function readPairingCode(text: string): string | null {
  const inAddress = /\/pair\/approve\?code=([0-9a-z-]+)/i.exec(text)?.[1];
  const code = normalizePairingCode(inAddress ?? text);
  return /^[0-9A-HJKMNP-TV-Z]{6}$/.test(code) ? code : null;
}
