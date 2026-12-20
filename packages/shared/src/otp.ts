/**
 * Phone OTP policy (Phase 0 issue #7, PRD FR-ID-1). One set of numbers shared by the
 * server guard (ops.otp_* in the auth-hardening migration, which hard-codes the same
 * values in SQL), the mobile resend timer and the lockout copy, so they cannot drift.
 */
export const OTP_POLICY = {
  /** Minimum seconds between two codes sent to the same number. */
  resendCooldownSeconds: 60,
  /** Codes sent to one number per IST day before sends are refused until tomorrow. */
  maxSendsPerPhonePerDay: 5,
  /** Codes sent from one device per IST day, across numbers. */
  maxSendsPerDevicePerDay: 10,
  /** Wrong codes within the window before verification locks. */
  maxVerifyFailures: 5,
  /** Rolling window for wrong-code counting, in minutes. */
  verifyWindowMinutes: 15,
  /** Wrong codes per IST day before verification locks until tomorrow. */
  maxVerifyFailuresPerDay: 15,
} as const;
