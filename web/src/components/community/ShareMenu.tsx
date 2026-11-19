'use client';

// Client Component: sharing needs the browser (Web Share API, clipboard). Where the device has a share sheet
// (phones, some desktops), the button opens it; elsewhere it opens a menu with copy link and a few networks.

import {
  CheckIcon,
  EnvelopeSimpleIcon,
  FacebookLogoIcon,
  LinkIcon,
  LinkedinLogoIcon,
  ShareNetworkIcon,
  WhatsappLogoIcon,
  XLogoIcon,
} from '@phosphor-icons/react';
import { useState, useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';

/** Links that open each network's own share page with the URL (and title where it takes one). */
export function shareLinks(url: string, title: string): { network: string; href: string }[] {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  return [
    { network: 'X', href: `https://x.com/intent/post?url=${u}&text=${t}` },
    { network: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { network: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { network: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}` },
  ];
}

const icons: Record<string, typeof XLogoIcon> = {
  X: XLogoIcon,
  LinkedIn: LinkedinLogoIcon,
  Facebook: FacebookLogoIcon,
  WhatsApp: WhatsappLogoIcon,
};

const noop = () => () => {};
// Touch devices with a share sheet. Desktop Chrome also has navigator.share, but its sheet is thin; the menu is
// more useful there.
const hasShareSheet = () => typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;

export function ShareMenu({ title, messages: m }: { title: string; messages: Messages['community'] }) {
  const nativeShare = useSyncExternalStore(noop, hasShareSheet, () => false);
  const [copied, setCopied] = useState(false);
  const url = () => window.location.href.split('#')[0]!;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard permission (an embedded browser): the address bar still has the link.
    }
  };

  const trigger = (
    <Button variant="outline" className="h-10 gap-2 rounded-full">
      <ShareNetworkIcon aria-hidden />
      {m.share}
    </Button>
  );

  if (nativeShare) {
    return (
      <Button
        variant="outline"
        className="h-10 gap-2 rounded-full"
        onClick={() => void navigator.share({ title, url: url() }).catch(() => {})}
      >
        <ShareNetworkIcon aria-hidden />
        {m.share}
      </Button>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuItem onSelect={() => void copy()}>
            <LinkIcon aria-hidden />
            {m.copyLink}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {shareLinks(typeof window === 'undefined' ? '' : url(), title).map(({ network, href }) => {
            const Icon = icons[network]!;
            return (
              <DropdownMenuItem key={network} asChild>
                <a href={href} target="_blank" rel="noopener noreferrer">
                  <Icon aria-hidden />
                  {interpolate(m.shareOn, { network })}
                </a>
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuItem asChild>
            <a href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(typeof window === 'undefined' ? '' : url())}`}>
              <EnvelopeSimpleIcon aria-hidden />
              {m.email}
            </a>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Announced without moving focus. */}
      <span role="status" className="sr-only">
        {copied ? m.copied : ''}
      </span>
      {copied && (
        <span aria-hidden className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <CheckIcon className="size-4" />
          {m.copied}
        </span>
      )}
    </>
  );
}
