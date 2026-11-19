'use client';

// Client Component: /guides/new and /paths/new. Creates an empty server-side draft (POST /guides or /paths), then
// replaces the URL with its builder, so Back doesn't create another one.

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/dictionaries';
import { createGuide, createPath } from '@/lib/api/generated';

export function CreateDraft({ kind, lang, messages: m }: { kind: 'guide' | 'path'; lang: Locale; messages: Messages['builder'] }) {
  const router = useRouter();
  const started = useRef(false); // React runs effects twice in development: create one draft, not two
  const [failed, setFailed] = useState(false);

  const create = async () => {
    setFailed(false);
    try {
      const { data } = kind === 'guide' ? await createGuide() : await createPath();
      if (data) router.replace(`/${lang}/${kind}s/${data.id}/edit`);
      else setFailed(true);
    } catch {
      setFailed(true);
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void create();
  });

  return failed ? (
    <div role="alert" className="mx-auto grid max-w-md justify-items-center gap-4 py-24 text-center">
      <p>{m.createFailed}</p>
      <Button variant="outline" className="rounded-full" onClick={() => void create()}>
        {m.retry}
      </Button>
    </div>
  ) : (
    <p role="status" className="py-24 text-center text-muted-foreground">
      {m.creating}
    </p>
  );
}
