import katex from 'katex';
import 'katex/dist/katex.min.css';

const SEGMENT_RE = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;

function mathHtml(tex, displayMode) {
  try {
    return katex.renderToString(tex, { displayMode, throwOnError: false });
  } catch {
    return null;
  }
}

export default function MathText({ text, className }) {
  const raw = String(text ?? '');
  if (!raw) return null;
  const parts = raw.split(SEGMENT_RE).filter((part) => part !== '');
  return (
    <span className={className}>
      {parts.map((part, index) => {
        if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
          const html = mathHtml(part.slice(2, -2), true);
          if (html) return <span key={index} dangerouslySetInnerHTML={{ __html: html }} />;
          return <span key={index}>{part}</span>;
        }
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          const html = mathHtml(part.slice(1, -1), false);
          if (html) return <span key={index} dangerouslySetInnerHTML={{ __html: html }} />;
          return <span key={index}>{part}</span>;
        }
        return <span key={index}>{part}</span>;
      })}
    </span>
  );
}
