import { useState } from "react";
import { SearchInput } from "@/components/ui/search-input";
import { COMPONENT_GUIDE, COMPONENT_IDS, componentAnchor, componentTitle, matches } from "./component-guide";
import { STYLEGUIDE_GROUPS, indexLabel } from "./sections-meta";

const SECTION_ITEMS = STYLEGUIDE_GROUPS.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label })));
const LINK = "block rounded-md transition-colors hover:text-foreground";

function Results({ query }: { query: string }) {
  // Names first: "card" should find Card before everything that mentions one.
  const named = COMPONENT_IDS.filter((id) => matches(query, ...COMPONENT_GUIDE[id].names));
  const described = COMPONENT_IDS.filter(
    (id) => !named.includes(id) && matches(query, ...COMPONENT_GUIDE[id].names, COMPONENT_GUIDE[id].use, COMPONENT_GUIDE[id].find),
  );
  const components = [...named, ...described];
  const sections = SECTION_ITEMS.filter((item) => matches(query, item.title, item.group));
  const total = components.length + sections.length;
  return (
    <div>
      <p role="status" className="mb-3 text-xs text-muted-foreground">
        {total === 0 ? "Nothing found. Try what you want to do, such as “delete” or “pick a date”." : `${total} found`}
      </p>
      {components.length > 0 && (
        <ul className="mb-4 space-y-1">
          {components.map((id) => (
            <li key={id}>
              <a href={`#${componentAnchor(id)}`} className={`${LINK} py-1.5 md:px-2 md:hover:bg-secondary`}>
                <span className="block break-words text-sm font-medium">{componentTitle(id)}</span>
                <span className="line-clamp-2 text-xs text-muted-foreground">{COMPONENT_GUIDE[id].use}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {sections.length > 0 && (
        <>
          <p className="mb-1 text-xs text-muted-foreground">Sections</p>
          <ul>
            {sections.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`} className={`${LINK} py-1.5 text-sm text-muted-foreground md:px-2 md:hover:bg-secondary`}>
                  {indexLabel(item)}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** The page's own navigation: every section, or what a search finds among the sections and components. */
export function DesignNav({ className }: { className?: string }) {
  const [query, setQuery] = useState("");
  return (
    <nav aria-label="Design system sections" className={className}>
      <SearchInput
        aria-label="Find a component, by name or by what it does"
        placeholder="Search"
        value={query}
        onValueChange={setQuery}
        className="mb-4"
      />
      {query.trim() ? (
        <Results query={query} />
      ) : (
        STYLEGUIDE_GROUPS.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="mb-1 text-xs text-muted-foreground">{group.label}</p>
            <ul className="grid grid-cols-2 gap-x-3 md:grid-cols-1">
              {group.items.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`} className={`${LINK} py-1.5 text-sm text-muted-foreground md:px-2 md:hover:bg-secondary`}>
                    {indexLabel(item)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </nav>
  );
}
