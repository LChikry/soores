'use client';

// Client Component (part of client forms): a labelled input with its hint and error, wired for assistive
// technology: aria-invalid, and aria-describedby pointing at whichever of the hint and the error is shown.

import { useId, type ComponentProps } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type FormFieldProps = ComponentProps<typeof Input> & {
  label: string;
  hint?: string;
  error?: string;
  optionalLabel?: string; // "(optional)", shown after the label
};

export function FormField({ label, hint, error, optionalLabel, id, className, ...input }: FormFieldProps) {
  const generated = useId();
  const inputId = id ?? generated;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className ?? 'grid gap-1.5'}>
      <Label htmlFor={inputId}>
        {label}
        {optionalLabel && <span className="font-normal text-muted-foreground">{optionalLabel}</span>}
      </Label>
      <Input id={inputId} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** The message above a form's submit button when the whole form failed (wrong password, too many attempts). */
export function FormAlert({ children }: { children: string | null }) {
  // role="alert": read out as soon as it appears, without moving the focus.
  return children ? (
    <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {children}
    </p>
  ) : null;
}
