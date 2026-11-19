'use client';

// Client Component: pick websites or publishers from what the API knows (GET /hosts?q=, /providers?q=). A combobox:
// type, then arrow keys and Enter pick a suggestion; picked values show as removable chips.

import { XIcon } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';

import { Input } from '@/components/ui/input';
import type { Messages } from '@/i18n/dictionaries';
import { interpolate } from '@/i18n/interpolate';
import { listHosts, listProviders } from '@/lib/api/generated';

export function AsyncMultiSelect({
  kind,
  label,
  placeholder,
  value,
  onChange,
  messages: m,
}: {
  kind: 'hosts' | 'providers';
  label: string;
  placeholder: string;
  value: string[];
  onChange: (next: string[]) => void;
  messages: Messages['filters'];
}) {
  const id = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 200);
    return () => clearTimeout(timer);
  }, [text]);

  const results = useQuery({
    queryKey: [kind, query],
    queryFn: async () => {
      const call = kind === 'hosts' ? listHosts : listProviders;
      return (await call({ query: { q: query || undefined }, throwOnError: true })).data;
    },
    enabled: open,
    staleTime: 5 * 60_000,
  });
  const options = (results.data ?? []).filter((option) => !value.includes(option)).slice(0, 8);
  const pick = (option: string) => {
    onChange([...value, option]);
    setText('');
    setActive(0);
  };

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {value.length > 0 && (
        <ul role="list" className="flex flex-wrap gap-2">
          {value.map((item) => (
            <li key={item} className="flex items-center gap-1 rounded-full bg-secondary py-1 ps-3 pe-1 text-sm">
              <span dir="auto">{item}</span>
              <button
                type="button"
                aria-label={interpolate(m.remove_value, { value: item })}
                onClick={() => onChange(value.filter((v) => v !== item))}
                className="rounded-full p-1 hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <XIcon aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <Input
          id={id}
          role="combobox"
          aria-expanded={open && options.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && options[active] ? `${id}-${active}` : undefined}
          autoComplete="off"
          placeholder={placeholder}
          value={text}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActive((i) => Math.min(i + 1, options.length - 1));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (event.key === 'Enter') {
              event.preventDefault(); // not the form's submit
              if (options[active]) pick(options[active]);
            } else if (event.key === 'Escape' && open) {
              event.stopPropagation(); // close the list, not the sheet
              setOpen(false);
            }
          }}
        />
        {open && (
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-lg border bg-popover p-1 shadow-md"
          >
            {results.isSuccess && options.length === 0 && <li className="px-2 py-1.5 text-sm text-muted-foreground">{m.noMatches}</li>}
            {options.map((option, index) => (
              <li
                key={option}
                id={`${id}-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseDown={(event) => event.preventDefault()} // keep focus in the input
                onClick={() => pick(option)}
                className={`cursor-pointer rounded-md px-2 py-1.5 text-sm ${index === active ? 'bg-accent' : ''}`}
                dir="auto"
              >
                {option}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
