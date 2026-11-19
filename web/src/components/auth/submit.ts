import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import type { Problem } from '@/lib/api/problem';

/** The form-wide message for a failed sign-in or sign-up. */
export function formErrorMessage(status: number | undefined, problem: Problem, messages: Messages['auth']): string {
  if (status === 401) return messages.wrongCredentials;
  // The right password for a banned account (release_2.md "Reports and moderation"): say so, with the reason.
  if (problem.code === 'banned') return problem.reason ? interpolate(messages.bannedReason, { reason: problem.reason }) : messages.banned;
  if (status === 429) {
    const minutes = Math.max(1, Math.ceil((problem.retryAfterSeconds ?? 60) / 60));
    return interpolate(messages.tooManyAttempts, { minutes: String(minutes) });
  }
  return messages.unexpected;
}
