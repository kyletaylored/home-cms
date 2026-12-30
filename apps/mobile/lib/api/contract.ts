import type { paths } from "./schema";

// Types for calling the API through its OpenAPI spec. `schema.ts` is generated from the spec, so a path,
// parameter, body or response that isn't in the contract fails `check-types`.

export type Method = "get" | "post" | "put" | "patch" | "delete";

type JsonContent<T> = T extends { content: { "application/json": infer Body } } ? Body : never;

type SuccessBody<O> = O extends { responses: infer Responses }
  ? JsonContent<Responses[Extract<keyof Responses, 200 | 201>]>
  : never;

type RequestBody<O> = O extends { requestBody?: infer Body } ? NonNullable<Body> : never;

// The client only speaks JSON, so file uploads, images and .ics exports are left out.
type IsJson<O> = [SuccessBody<O>] extends [never]
  ? false
  : [RequestBody<O>] extends [never]
    ? true
    : [JsonContent<RequestBody<O>>] extends [never]
      ? false
      : true;

/** The spec's paths with a JSON operation for a method, such as `/recipes/{id}` for `get`. They omit `/api`. */
export type PathFor<M extends Method> = {
  [P in keyof paths]: paths[P] extends Record<M, infer O extends object> ? (IsJson<O> extends true ? P : never) : never;
}[keyof paths];

type Operation<M extends Method, P extends PathFor<M>> = paths[P] extends Record<M, infer O> ? O : never;

/** What `data` holds when a call succeeds, for example `ApiData<"get", "/chores/board">`. */
export type ApiData<M extends Method, P extends PathFor<M>> =
  SuccessBody<Operation<M, P>> extends { data: infer Data } ? NonNullable<Data> : never;

/** The JSON body an operation takes; `never` when it takes none. */
export type ApiBody<M extends Method, P extends PathFor<M>> =
  JsonContent<RequestBody<Operation<M, P>>>;

type Params<O, K extends "path" | "query"> = O extends { parameters: { [Key in K]?: infer Value } }
  ? NonNullable<Value>
  : never;

// `never` when the operation has none, optional when every parameter is optional, required otherwise.
type ParamField<K extends string, Value> = [Value] extends [never]
  ? { [Key in K]?: never }
  : object extends Value
    ? { [Key in K]?: Value }
    : { [Key in K]: Value };

/** The path and query parameters of an operation. */
export type ApiParams<M extends Method, P extends PathFor<M>> = ParamField<"path", Params<Operation<M, P>, "path">> &
  ParamField<"query", Params<Operation<M, P>, "query">>;

type BodyField<Body> = [Body] extends [never] ? { body?: never } : { body: Body };

/** Everything an operation takes. */
export type ApiRequest<M extends Method, P extends PathFor<M>> = ApiParams<M, P> & BodyField<ApiBody<M, P>>;

/** The request argument, which can be left out when nothing in it is required. */
export type RequestArgs<Request> = object extends Request ? [request?: Request] : [request: Request];

interface UrlParams {
  path?: Record<string, unknown>;
  query?: Record<string, unknown>;
}

/** `/recipes/{id}` with `{ path: { id: "a b" } }` → `/api/recipes/a%20b`. Undefined query values are left out. */
export function apiPath(path: string, params: UrlParams = {}): string {
  const pathname = path.replace(/\{(\w+)\}/g, (_match, name: string) => encodeURIComponent(String(params.path?.[name])));
  const query = Object.entries(params.query ?? {})
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");
  return `/api${pathname}${query ? `?${query}` : ""}`;
}
