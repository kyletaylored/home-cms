import type { apiClient } from "../client";
import { apiPath } from "../contract";

describe("apiPath", () => {
  it("adds the /api prefix", () => {
    expect(apiPath("/family-members")).toBe("/api/family-members");
  });

  it("fills and encodes path parameters", () => {
    expect(apiPath("/chores/{id}/assignments/{assignmentId}", { path: { id: "a/b", assignmentId: "2" } })).toBe(
      "/api/chores/a%2Fb/assignments/2",
    );
  });

  it("encodes the query and leaves out undefined values", () => {
    expect(apiPath("/recipes", { query: { limit: "50", search: "mac & cheese", cuisine: undefined } })).toBe(
      "/api/recipes?limit=50&search=mac%20%26%20cheese",
    );
  });
});

// Never called: `check-types` fails if one of these stops being an error, which would mean the client no
// longer enforces the spec.
export function contractViolations(client: typeof apiClient) {
  // @ts-expect-error no such path
  client.get("/recipez");
  // @ts-expect-error the path has no DELETE operation
  client.delete("/chores/board");
  // @ts-expect-error the upload is multipart, which this client can't send
  client.post("/recipes/{id}/image", { path: { id: "" } });
  // @ts-expect-error the path parameter is required
  client.get("/recipes/{id}");
  // @ts-expect-error `week_start` is required
  client.get("/meal-plans", { query: {} });
  // @ts-expect-error unknown query parameter
  client.get("/recipes", { query: { cuisin: "Thai" } });
  // @ts-expect-error the body is required
  client.post("/auth/verify-pin");
  // @ts-expect-error wrong type in the body
  client.post("/auth/verify-pin", { body: { pin: 1234 } });
  // @ts-expect-error a GET takes no body
  client.get("/recipes", { body: {} });
  // @ts-expect-error the response type comes from the spec
  client.get("/chores/board").then((res) => res.data?.chores);
  // @ts-expect-error the same for a response that is one shared schema
  client.get("/shopping-list", { query: { week_start: "" } }).then((res) => res.data?.toBuy);
  // @ts-expect-error the response can't be declared by hand
  client.get<{ items: string[] }>("/chores/board");
}
