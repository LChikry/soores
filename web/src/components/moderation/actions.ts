'use client';

// The moderator actions as plain functions that resolve to an error message or null, the shape ReasonDialog wants.

import {
  banUser,
  dismissReports,
  removeContent,
  restoreContent,
  unbanUser,
  type RemoveContentData,
  type DismissReportsData,
} from '@/lib/api/generated';
import { asProblem, problemMessage, type ProblemMessages } from '@/lib/api/problem';

type Result = { error?: unknown; response?: Response };

async function run(call: () => Promise<Result>, messages: ProblemMessages): Promise<string | null> {
  try {
    const { error, response } = await call();
    return response?.ok ? null : problemMessage(asProblem(error), response?.status, messages);
  } catch {
    return messages.unexpected;
  }
}

export type ContentTarget = RemoveContentData['path']['type'];
export type AnyTarget = DismissReportsData['path']['type'];

export const moderate = {
  remove: (type: ContentTarget, id: string, reason: string, m: ProblemMessages) =>
    run(() => removeContent({ path: { type, id }, body: { reason } }), m),
  restore: (type: ContentTarget, id: string, reason: string, m: ProblemMessages) =>
    run(() => restoreContent({ path: { type, id }, body: { reason } }), m),
  dismiss: (type: AnyTarget, id: string, reason: string, m: ProblemMessages) =>
    run(() => dismissReports({ path: { type, id }, body: { reason } }), m),
  ban: (userId: string, reason: string, removeAll: boolean, m: ProblemMessages) =>
    run(() => banUser({ path: { id: userId }, body: { reason, removeContent: removeAll } }), m),
  unban: (userId: string, reason: string, m: ProblemMessages) =>
    run(() => unbanUser({ path: { id: userId }, body: { reason } }), m),
};
