import type { LegalSection } from "@/market/lib/legal";

export function LegalSections({ sections }: { sections: LegalSection[] }) {
  return (
    <div className="divide-y divide-ink/10">
      {sections.map((section, index) => (
        <section key={section.heading} className="py-7 first:pt-0 last:pb-0">
          <p className="font-sans text-[11px] font-normal uppercase tracking-[0.2em] text-ink/45">
            {String(index + 1).padStart(2, "0")}
          </p>
          <h2 className="mt-2 font-display text-[1.05rem] font-extrabold leading-snug tracking-tight text-ink">
            {section.heading}
          </h2>
          <div className="mt-3 space-y-3">
            {section.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="font-sans text-[13px] font-normal leading-relaxed tracking-wide text-muted"
              >
                {paragraph}
              </p>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
