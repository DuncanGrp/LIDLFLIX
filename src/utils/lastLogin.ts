const LAST_LOGIN_KEY = 'lidlflix_last_login_identifier_v1';

export function readLastLoginIdentifier(): string {
  try {
    return (localStorage.getItem(LAST_LOGIN_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function rememberLoginIdentifier(identifier: string): void {
  const clean = identifier.trim().slice(0, 120);
  if (!clean || /^lidl/i.test(clean)) return; // never persist raw access keys
  if (!clean.includes('@') && !/^[a-zA-Z0-9._]{3,24}$/.test(clean)) return;
  try {
    localStorage.setItem(LAST_LOGIN_KEY, clean);
  } catch {
    // Ignore storage errors
  }
}
