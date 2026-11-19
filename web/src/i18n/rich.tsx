import { Fragment, type ReactNode } from 'react';

/**
 * Like interpolate(), with elements as values: richText('Added by {name} on {date}', { name: <Link…/>, date })
 * keeps each language's word order while the name stays a link.
 */
export function richText(template: string, values: Record<string, ReactNode>): ReactNode {
  return template.split(/(\{\w+\})/g).map((part, index) => {
    const key = /^\{(\w+)\}$/.exec(part)?.[1];
    return <Fragment key={index}>{key && key in values ? values[key] : part}</Fragment>;
  });
}
