/** Cookie names used by the site. None holds personal data in plain text. */
export const VISITOR_COOKIE = "vid";
export const HEADLINE_COOKIE = "hv";
/** Signed waitlist id, so only the person who signed up can create their invite. */
export const SIGNUP_COOKIE = "wl";
/** Share codes of results this browser created, so the owner sees the share box. */
export const RESULT_COOKIE = "qr";
export const INVITE_COOKIE = "inv";
export const DASHBOARD_COOKIE = "dash";

export const YEAR = 60 * 60 * 24 * 365;

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
