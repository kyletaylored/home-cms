import { useEffect } from "react";
import { SECTIONS } from "./sections";
import type { SectionId } from "./sections-meta";
import { BareSection } from "./specimen";

/** One section and nothing else, for the size previews and the picture comparison: ?section=buttons&theme=dark */
export default function SectionPreview() {
  const params = new URLSearchParams(window.location.search);
  const section = params.get("section") ?? "";
  const dark = params.get("theme") === "dark";
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  if (!Object.hasOwn(SECTIONS, section)) {
    return (
      <p>
        There is no such section. See the <a className="underline" href={`${import.meta.env.BASE_URL}design/`} target="_top">design system</a>.
      </p>
    );
  }
  const SectionBody = SECTIONS[section as SectionId];
  return (
    <BareSection value>
      <SectionBody />
    </BareSection>
  );
}
