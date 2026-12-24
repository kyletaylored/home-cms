import { describe, expect, it } from "vitest";
import { fixNullableRefs } from "./nullable-refs";

const ref = { $ref: "#/components/schemas/FamilyMember" };

describe("fixNullableRefs", () => {
  it("makes a nullable reference accept null", () => {
    const schema = { properties: { member: { allOf: [ref, { type: ["object", "null"] }] } } };
    expect(fixNullableRefs(schema)).toEqual({ properties: { member: { anyOf: [ref, { type: "null" }] } } });
  });

  it("keeps the properties of an extended nullable schema", () => {
    const extra = { properties: { a: { type: "string" } }, required: ["a"] };
    expect(fixNullableRefs({ allOf: [ref, { type: ["object", "null"], ...extra }] })).toEqual({
      anyOf: [{ allOf: [ref, { type: "object", ...extra }] }, { type: "null" }],
    });
  });

  it("leaves other schemas alone", () => {
    const schema = { allOf: [ref, { type: "object", properties: { a: { type: ["string", "null"] } } }] };
    expect(fixNullableRefs(schema)).toEqual(schema);
  });
});
