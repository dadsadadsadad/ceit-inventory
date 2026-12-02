"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";

type GuideGroup = {
  title: string;
  sections: readonly { id: string; title: string }[];
};

// the list of sections, marks the one on screen
export function GuideContents({ groups }: { groups: readonly GuideGroup[] }) {
  const [current, setCurrent] = useState(groups[0].sections[0].id);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((candidate) => candidate.isIntersecting);
        if (entry) {
          setCurrent(entry.target.id);
        }
      },
      { rootMargin: "-20% 0px -75% 0px" },
    );
    for (const section of document.querySelectorAll(".guide-section")) {
      observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);

  const title = groups
    .flatMap((group) => group.sections)
    .find((section) => section.id === current)?.title;

  return (
    <nav className="guide-contents" aria-label="On this page">
      <button
        type="button"
        className="guide-contents-toggle"
        aria-expanded={open}
        aria-controls="guide-contents-list"
        onClick={() => setOpen(!open)}
      >
        <span className="muted flex-none font-normal">On this page</span>
        <span className="min-w-0 truncate">{title}</span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      <div id="guide-contents-list" className="guide-contents-list" data-open={open || undefined}>
        {groups.map((group) => (
          <div key={group.title}>
            <p>{group.title}</p>
            <ul>
              {group.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    aria-current={section.id === current ? "location" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
