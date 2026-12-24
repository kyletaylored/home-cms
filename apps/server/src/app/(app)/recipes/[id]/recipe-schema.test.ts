import { describe, it, expect } from "vitest";
import { serializeJsonLd } from "./recipe-schema";

describe("serializeJsonLd", () => {
  it("escapes < characters so entity-decoded </script> cannot break out of script tag", () => {
    const output = serializeJsonLd({
      "@type": "Recipe",
      name: "Soup </script><script>alert(1)</script>",
      description: "<!-- comment -->",
    });

    expect(output).not.toContain("<");
    expect(output).not.toContain("</script>");
    expect(output).toContain("\\u003c/script>");
    expect(JSON.parse(output)).toEqual({
      "@type": "Recipe",
      name: "Soup </script><script>alert(1)</script>",
      description: "<!-- comment -->",
    });
  });
});
