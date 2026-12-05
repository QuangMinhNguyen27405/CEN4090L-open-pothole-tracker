import type { ReactNode } from "react";

export const CONTACT_EMAIL = "openpotholemap@gmail.com";
export const EFFECTIVE_DATE = "December 4, 2026";

export function ContactLink() {
  return <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
}

export default function LegalPage({ title, intro, sections }: {
  title: string;
  intro: ReactNode;
  sections: Array<{ heading: string; body: ReactNode }>;
}) {
  return (
    <main className="flex-1 px-4 py-10">
      <article className="mx-auto max-w-3xl space-y-6 text-sm leading-relaxed sm:text-base">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="text-muted-foreground">Effective {EFFECTIVE_DATE}</p>
          <div>{intro}</div>
        </header>
        <nav aria-label="On this page" className="rounded-md border border-border p-4">
          <h2 className="mb-2 font-semibold">On this page</h2>
          <ol className="list-decimal space-y-1 pl-5">
            {sections.map((section, i) => (
              <li key={section.heading}><a className="underline" href={`#section-${i + 1}`}>{section.heading}</a></li>
            ))}
          </ol>
        </nav>
        {sections.map((section, i) => (
          <section key={section.heading} id={`section-${i + 1}`} className="scroll-mt-4 space-y-2">
            <h2 className="text-xl font-semibold">{i + 1}. {section.heading}</h2>
            <div className="space-y-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{section.body}</div>
          </section>
        ))}
      </article>
    </main>
  );
}
