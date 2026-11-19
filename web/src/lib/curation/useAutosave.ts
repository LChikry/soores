'use client';

// Autosave for the guide and path builders (release_2.md "Builders and lifecycle"): about 1.5 s after the last
// change the whole document is PUT with its version. A stale version (another tab saved meanwhile) answers 409 and
// stops autosaving until the author reloads; 422 shows the field errors; a lost connection retries when it is back.

import { useCallback, useEffect, useRef, useState } from 'react';

import { asProblem, type Problem } from '@/lib/api/problem';

export type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'offline' | 'stale' | 'invalid' | 'error';

type SaveResult = { data?: { version: number }; error?: unknown; response?: Response };

export function useAutosave({
  initialVersion,
  changeCount,
  save,
  delay = 1500,
}: {
  initialVersion: number;
  changeCount: number; // bumped by the builder on every edit
  save: (version: number) => Promise<SaveResult>; // sends the current document
  delay?: number;
}) {
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<Problem | null>(null);
  const version = useRef(initialVersion);
  const saved = useRef(changeCount); // the change count the server has
  const running = useRef<Promise<boolean> | null>(null);
  const saveRef = useRef(save);
  const changes = useRef(changeCount);
  const halted = useRef(false); // stale: never overwrite the newer version
  useEffect(() => {
    saveRef.current = save;
    changes.current = changeCount;
  });

  const run = useCallback(async (): Promise<boolean> => {
    if (halted.current) return false;
    if (running.current) {
      await running.current; // one request at a time, then save what changed meanwhile
      if (saved.current === changes.current) return true;
    }
    const target = changes.current;
    const attempt = (async () => {
      setStatus('saving');
      try {
        const { data, error, response } = await saveRef.current(version.current);
        if (data) {
          version.current = data.version;
          saved.current = target;
          setErrors({});
          setProblem(null);
          setStatus(changes.current === target ? 'saved' : 'unsaved');
          return true;
        }
        const failure = asProblem(error);
        setProblem({ ...failure, status: response?.status });
        if (failure.code === 'stale_version') {
          halted.current = true;
          setStatus('stale');
        } else if (response?.status === 422 || response?.status === 400) {
          setErrors(failure.errors ?? {});
          setStatus('invalid');
        } else {
          setStatus('error');
        }
        return false;
      } catch {
        setStatus('offline');
        return false;
      }
    })();
    running.current = attempt;
    const ok = await attempt;
    running.current = null;
    return ok;
  }, []);

  // Debounced save after each change.
  useEffect(() => {
    if (changeCount === saved.current || halted.current) return;
    setStatus('unsaved');
    const timer = setTimeout(() => void run(), delay);
    return () => clearTimeout(timer);
  }, [changeCount, delay, run]);

  // Back online: save what is waiting.
  useEffect(() => {
    const retry = () => {
      if (changes.current !== saved.current) void run();
    };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [run]);

  // Leaving with unsaved changes: the browser asks first.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (changes.current !== saved.current && !halted.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  /** Saves now (before publishing). True when the server has the latest changes. */
  const flush = useCallback(async () => (changes.current === saved.current && !running.current ? true : run()), [run]);

  return { status, errors, problem, flush, version: () => version.current };
}
