export const SUPER_ADMIN_EMAIL = '674259025@webmail.npru.ac.th';

const BOOTSTRAP_ADMIN_EMAILS = new Set([SUPER_ADMIN_EMAIL]);

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

export function isBootstrapAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return BOOTSTRAP_ADMIN_EMAILS.has(email.trim().toLowerCase());
}
