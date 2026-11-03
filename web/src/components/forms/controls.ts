import { cn } from 'cn';

// Native <select> and <textarea> styled like shadcn's <Input>: native controls keep the platform's keyboard and
// screen-reader behavior, and the phone's own picker.
const base =
  'w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 disabled:opacity-50 md:text-sm dark:bg-input/30';

export const selectClassName = cn(base, 'h-9 py-1');
export const textareaClassName = cn(base, 'min-h-28 py-2');
