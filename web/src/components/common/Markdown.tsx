import ReactMarkdown from 'react-markdown';

// Prose rhythm for rendered Markdown, with logical properties (RTL).
const prose = [
  'max-w-[70ch] leading-relaxed',
  '[&>*+*]:mt-[0.85em]',
  '[&_h1]:mt-6 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold',
  '[&_h3]:mt-5 [&_h3]:font-semibold [&_h4]:mt-5 [&_h4]:font-semibold',
  '[&_ul]:list-disc [&_ul]:ps-6 [&_ol]:list-decimal [&_ol]:ps-6 [&_li+li]:mt-1',
  '[&_blockquote]:border-s-4 [&_blockquote]:ps-4 [&_blockquote]:text-muted-foreground',
  '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:text-[0.9em]',
  '[&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-muted [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0',
].join(' ');

// A guide's notes and exercises. Raw HTML is never rendered (react-markdown leaves it out unless a plugin is added),
// and links to other sites open in a new tab without telling them where the reader came from. No hooks: shared.
export function Markdown({ children, lang }: { children: string; lang?: string }) {
  return (
    <div dir="auto" lang={lang} className={prose}>
      <ReactMarkdown
        skipHtml
        components={{
          a: ({ href, children: text }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="font-medium underline underline-offset-4">
              {text}
            </a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
