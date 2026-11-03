import { notFound } from 'next/navigation';

// A URL under /{lang} that matches no other route lands here. Calling
// notFound() inside the [lang] segment answers 404 with [lang]/not-found.tsx,
// which is localized and keeps the app shell. Without this file, Next.js would
// answer with its default English 404 page, because the root layout is
// [lang]/layout.tsx.
//
// Known limit (Next.js 16.4, Cache Components, dynamic root layout): the
// server sends the 404 status with an empty document, and the browser renders
// the page. See BUILD_NOTES.md, open questions.

// Cache Components needs one known value to validate the route at build time;
// real unknown URLs are rendered when requested.
export async function generateStaticParams() {
  return [{ rest: ['not-found'] }];
}

// This route only ever answers 404, so there is no page to show instantly:
// without this, the instant-navigation check in development reports that the
// segment "could not render" (notFound() is its only output).
export const instant = false;

export default function CatchAllPage() {
  notFound();
}
