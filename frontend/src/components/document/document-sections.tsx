import type { DocumentSection } from "@/types/document";

type DocumentSectionsProps = {
  sections: DocumentSection[];
};

export function DocumentSections({ sections }: DocumentSectionsProps) {
  return (
    <div className="divide-y divide-border">
      {sections.map((section, index) => (
        <section key={section.heading} className="py-7 first:pt-0 last:pb-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
            {String(index + 1).padStart(2, "0")}
          </p>
          <h2 className="mt-2 font-display text-lg font-semibold tracking-tight text-ink">
            {section.heading}
          </h2>
          <div className="mt-3 space-y-3">
            {section.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="text-sm leading-relaxed text-muted"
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
