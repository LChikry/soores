// Spring answers errors as RFC 9457 problem details (ErrorHandler.java). The generated client types them as
// `unknown`, so this reads the parts the app uses.

/** Stable business error codes (release_2.md "Error codes"), translated by the app. */
export const problemCodes = [
  'banned',
  'own_content',
  'stale_version',
  'already_reported',
  'blocked',
  'incomplete',
  'invalid',
] as const;
export type ProblemCode = (typeof problemCodes)[number];

export interface Problem {
  status?: number;
  detail?: string;
  code?: string;
  errors?: Record<string, string>; // field → message: 400 (validation), 409 (taken username), 422 incomplete/invalid
  retryAfterSeconds?: number; // 429
  resourceId?: string; // 409: the link is already this resource
  currentVersion?: number; // 409 stale_version
  reason?: string; // 403 banned: why
}

export function asProblem(error: unknown): Problem {
  return typeof error === 'object' && error !== null ? (error as Problem) : {};
}

export function isProblemCode(code: string | undefined): code is ProblemCode {
  return (problemCodes as readonly (string | undefined)[]).includes(code);
}

/** The localized messages for problems: one per code, plus what HTTP statuses alone say. */
export type ProblemMessages = Record<ProblemCode, string> & {
  signIn: string; // 401
  forbidden: string; // 403 without a code
  notFound: string; // 404
  rateLimited: string; // 429, with {minutes}
  unexpected: string; // anything else, offline included
};

/**
 * One sentence for a failed request: the code's own message when the server sent one, else what the status means.
 * `status` comes from the response (undefined when the request never reached the server).
 */
export function problemMessage(problem: Problem, status: number | undefined, messages: ProblemMessages): string {
  if (isProblemCode(problem.code)) {
    const message = messages[problem.code];
    return problem.code === 'banned' && problem.reason ? `${message} ${problem.reason}` : message;
  }
  switch (status ?? problem.status) {
    case 401:
      return messages.signIn;
    case 403:
      return messages.forbidden;
    case 404:
      return messages.notFound;
    case 429: {
      const minutes = Math.max(1, Math.ceil((problem.retryAfterSeconds ?? 60) / 60));
      return messages.rateLimited.replace('{minutes}', String(minutes));
    }
    default:
      return messages.unexpected;
  }
}
