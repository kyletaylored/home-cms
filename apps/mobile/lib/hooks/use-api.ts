import { useCallback, useEffect, useRef, useState } from "react";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { apiPath, type ApiData, type ApiParams, type ApiRequest, type PathFor, type RequestArgs } from "@/lib/api/contract";
import { getCacheAge } from "@/lib/cache/local-cache";

interface UseApiOptions<T> {
  cacheKey?: string;
  loadFromCache?: () => Promise<T | null>;
  saveToCache?: (data: T) => Promise<void>;
}

interface UseApiResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  offline: boolean;
  cacheAgeMs: number | null;
  refetch: () => Promise<void>;
}

/** Loads a `GET` operation from the OpenAPI spec. Pass `null` as `params` to wait, for example for an id. */
export function useApi<P extends PathFor<"get">>(
  path: P,
  params: ApiParams<"get", P> | null,
  options: UseApiOptions<ApiData<"get", P>> = {},
): UseApiResult<ApiData<"get", P>> {
  const [data, setData] = useState<ApiData<"get", P> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [cacheAgeMs, setCacheAgeMs] = useState<number | null>(null);

  // `params` is a new object on every render, so the callback depends on the URL it produces.
  const url = params ? apiPath(path, params) : null;

  // An answer for an earlier URL, such as last week's plan, is dropped.
  const currentUrl = useRef(url);
  currentUrl.current = url;

  const fetchData = useCallback(async () => {
    if (!params) return;
    const isCurrent = () => currentUrl.current === url;
    setLoading(true);
    setError(null);
    try {
      // TypeScript can't resolve the argument list while `P` is generic; the caller's `params` are checked above.
      const res = await apiClient.get(path, ...([params] as unknown as RequestArgs<ApiRequest<"get", P>>));
      if (!isCurrent()) return;
      if (res.error) {
        setError(res.error.message);
      } else if (res.data !== null) {
        setData(res.data);
        setOffline(false);
        if (options.saveToCache) await options.saveToCache(res.data);
      }
    } catch (e) {
      if (!isCurrent()) return;
      if (e instanceof ApiOfflineError) {
        setOffline(true);
        if (options.loadFromCache) {
          const cached = await options.loadFromCache();
          if (cached && isCurrent()) setData(cached);
        }
        if (options.cacheKey) {
          const age = await getCacheAge(options.cacheKey);
          if (isCurrent()) setCacheAgeMs(age);
        }
      } else {
        setError(e instanceof Error ? e.message : "Unknown error");
      }
    } finally {
      if (isCurrent()) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  useEffect(() => {
    setData(null);
    fetchData();
  }, [fetchData]);

  return { data, loading, error, offline, cacheAgeMs, refetch: fetchData };
}
