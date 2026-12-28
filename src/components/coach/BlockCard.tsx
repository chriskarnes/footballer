/**
 * A tile headed in the academy's solid colour: the one thing on the page
 * that's the trainer's to do next (the open setup step, inviting the first
 * players). The body stays white, so its fields and links read as anywhere.
 */
export function BlockCard({ as: Tag = 'section', eyebrow, title, line, children }: {
  as?: 'section' | 'li'; eyebrow?: React.ReactNode; title: string; line?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <Tag className="card overflow-hidden">
      <div className="border-b border-brand-edge bg-surface-brand p-5 text-on-surface-brand">
        {eyebrow && <p className="mb-1 text-body-sm font-semibold text-on-surface-brand-variant">{eyebrow}</p>}
        <h2 className="loud text-[26px]">{title}</h2>
        {line && <p className="mt-1.5 text-body-lg leading-snug text-on-surface-brand-variant">{line}</p>}
      </div>
      <div className="px-5 pb-5">{children}</div>
    </Tag>
  );
}
