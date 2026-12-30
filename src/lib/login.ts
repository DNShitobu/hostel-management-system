/** An email address, or a phone number. +233 24... and 024... are the same Ghana number. */
export function normaliseLogin(value: string) {
  const login = value.trim();
  return login.includes("@")
    ? { email: login.toLowerCase() }
    : { phone: login.replace(/[\s().-]/g, "").replace(/^\+233/, "0") };
}
