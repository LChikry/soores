import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type * as z from 'zod';

import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import type { Problem } from '@/lib/api/problem';

type ErrorMessages = Messages['auth']['errors'];

/**
 * Turns zod's issues into our own localized messages. The rules come from the generated schemas (the server's
 * annotations); only the wording is ours. Pass it to zodResolver: zodResolver(schema, { error: zodMessages(m) }).
 */
export function zodMessages(messages: ErrorMessages) {
  return (issue: z.core.$ZodRawIssue): string => {
    const empty = issue.input === undefined || issue.input === '';
    switch (issue.code) {
      case 'too_small':
        return empty ? messages.required : interpolate(messages.tooShort, { min: String(issue.minimum) });
      case 'too_big':
        return interpolate(messages.tooLong, { max: String(issue.maximum) });
      case 'invalid_format':
        if (empty) return messages.required;
        return issue.format === 'email' ? messages.email : messages.pattern;
      case 'invalid_type':
      case 'invalid_value': // an enum: a <select> left on its placeholder
        return empty ? messages.required : messages.invalid;
      default:
        return messages.invalid;
    }
  };
}

/**
 * Shows the server's field errors next to the fields (400: validation the browser didn't catch; 409: a taken email
 * or username). `known` maps a field to a localized message; other fields get a generic one. Returns true when at
 * least one field got an error.
 */
export function showServerFieldErrors<T extends FieldValues>(
  problem: Problem,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
  messages: ErrorMessages,
  known: Partial<Record<Path<T>, string>> = {},
): boolean {
  let shown = false;
  for (const field of Object.keys(problem.errors ?? {})) {
    if (!(fields as readonly string[]).includes(field)) continue;
    const name = field as Path<T>;
    setError(name, { type: 'server', message: known[name] ?? messages.invalid });
    shown = true;
  }
  return shown;
}
