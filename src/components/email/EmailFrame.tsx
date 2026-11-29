// Renders stored email HTML in a locked-down iframe (no scripts, opaque origin).
// Links open in a new tab: carrier tracking sites (TNT etc.) refuse to load inside
// an iframe, so a click that navigated the frame itself showed "refused to connect".
export default function EmailFrame({ html, title, className }: { html: string; title: string; className?: string }) {
  const base = '<base target="_blank">';
  const doc = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + base) : base + html;
  return (
    <iframe
      srcDoc={doc}
      title={title}
      className={className}
      sandbox="allow-popups allow-popups-to-escape-sandbox"
    />
  );
}
