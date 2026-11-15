/**
 * Indian mobile numbers. Login is by phone, one account per number
 * (docs/implementation/02-architecture.md).
 */

/** Returns the number in E.164 form (+91XXXXXXXXXX), or null if it is not an Indian mobile. */
export function normaliseIndianMobile(input: string): string | null {
  let digits = input.replace(/[\s()-]/g, "");
  if (digits.startsWith("+91")) digits = digits.slice(3);
  else if (digits.startsWith("0091")) digits = digits.slice(4);
  else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

/** Shows a number as +91 98765 43210, for screens only. */
export function displayIndianMobile(e164: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}

/** A one-time login code is six digits. */
export function isLoginCode(input: string): boolean {
  return /^\d{6}$/.test(input);
}
