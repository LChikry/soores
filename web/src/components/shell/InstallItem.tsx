'use client';

// Client Component: whether the app can be installed is known only in the browser. Nothing is shown on the
// server or while hydrating, nor where installing isn't possible (see lib/pwa/install.ts).
//
// Chromium browsers open their own install dialog. Safari has none, so ours says where its menu command is.

import { DownloadSimpleIcon } from '@phosphor-icons/react';
import { useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import type { Messages } from '@/i18n/dictionaries';
import { promptInstall, useInstallMethod, type InstallMethod } from '@/lib/pwa/install';

import { railItemClassName, RailItemContent } from './RailItem';

export type Installer = { method: InstallMethod; install: () => void; dialog: ReactNode };

/**
 * One per rail: the desktop entry and the phones' "More" item share it. The dialog lives here rather than in the
 * menu item, because the menu (and everything in it) unmounts when it closes.
 */
export function useInstaller(labels: Messages['install']): Installer {
  const method = useInstallMethod();
  const [open, setOpen] = useState(false);

  const install = () => {
    if (method === 'prompt') void promptInstall();
    else setOpen(true);
  };

  const dialog =
    method === 'ios' || method === 'mac-safari' ? (
      <Dialog open={open} onOpenChange={setOpen}>
        {/* showCloseButton={false}: the built-in × has an English-only label; the button and Escape close it. */}
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{labels.dialogTitle}</DialogTitle>
            <DialogDescription>{labels.dialogBody}</DialogDescription>
          </DialogHeader>
          <p className="text-sm">{method === 'ios' ? labels.ios : labels.macSafari}</p>
          <DialogFooter>
            <DialogClose asChild>
              <Button>{labels.close}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    ) : null;

  return { method, install, dialog };
}

/** Rail entry (desktop). */
export function InstallRailItem({ installer, label }: { installer: Installer; label: string }) {
  if (!installer.method) return null;
  return (
    <button type="button" className={railItemClassName} onClick={installer.install}>
      <RailItemContent icon={DownloadSimpleIcon} label={label} />
    </button>
  );
}

/** Item inside the "More" menu (phones). */
export function InstallMenuItem({ installer, label }: { installer: Installer; label: string }) {
  if (!installer.method) return null;
  return (
    <DropdownMenuItem
      // Wait for the menu to finish closing (and hand focus back to its button) before a dialog takes focus.
      onSelect={() => setTimeout(installer.install, 0)}
    >
      <DownloadSimpleIcon aria-hidden />
      {label}
    </DropdownMenuItem>
  );
}
