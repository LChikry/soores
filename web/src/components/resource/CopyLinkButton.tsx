'use client';

// Client Component: copying needs the browser's clipboard (FR-CNT-03, share a page by its URL).

import { CheckIcon, LinkIcon } from '@phosphor-icons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

export function CopyLinkButton({ label, copiedLabel }: { label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard permission (an embedded browser): nothing to do, the address bar still has the link.
    }
  };

  return (
    <Button variant="outline" className="h-10 gap-2 rounded-full" onClick={copy} aria-live="polite">
      {copied ? <CheckIcon aria-hidden /> : <LinkIcon aria-hidden />}
      {copied ? copiedLabel : label}
    </Button>
  );
}
