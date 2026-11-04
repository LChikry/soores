// Spring answers errors as RFC 9457 problem details (ErrorHandler.java). The generated client types them as
// `unknown`, so this reads the parts forms use.

export interface Problem {
  status?: number;
  detail?: string;
  errors?: Record<string, string>; // field → message, for 400 (validation) and 409 (taken email/username)
  retryAfterSeconds?: number; // 429
  resourceId?: string; // 409: the link is already this resource
}

export function asProblem(error: unknown): Problem {
  return typeof error === 'object' && error !== null ? (error as Problem) : {};
}
