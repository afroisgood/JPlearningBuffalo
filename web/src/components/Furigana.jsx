// Renders text that marks readings as ｜漢字《かんじ》 with <ruby> elements.
// Built from React elements (never innerHTML), so note text cannot inject markup.

const RUBY = /｜([^｜《》\n]+)《([^《》\n]+)》/g;

export function Ruby({ text }) {
  if (!text) return null;
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(RUBY)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(
      <ruby key={m.index}>
        {m[1]}
        <rp>(</rp>
        <rt>{m[2]}</rt>
        <rp>)</rp>
      </ruby>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/** Multi-line text: lines starting with "- " become a bullet list. */
export function RubyBlock({ text }) {
  const blocks = [];
  let bullets = [];
  const flush = () => {
    if (bullets.length) {
      blocks.push(
        <ul key={`ul${blocks.length}`}>
          {bullets.map((b, i) => (
            <li key={i}>
              <Ruby text={b} />
            </li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };
  for (const line of (text ?? "").split("\n")) {
    if (/^\s*[-・•]\s+/.test(line)) {
      bullets.push(line.replace(/^\s*[-・•]\s+/, ""));
    } else {
      flush();
      if (line.trim()) {
        blocks.push(
          <p key={`p${blocks.length}`}>
            <Ruby text={line} />
          </p>,
        );
      }
    }
  }
  flush();
  return <div className="ruby-block">{blocks}</div>;
}

/** Removes the reading marks, e.g. for plain-text answers. */
export function stripRuby(text) {
  return (text ?? "").replace(RUBY, "$1");
}
