/** Only the Vite and Vercel request handlers may use this client. */
export interface ApiNinjasOptions {
  apiKey?: string;
  fetcher?: (input: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
}

type ApiNinjasRequest = ApiNinjasOptions & {
  endpoint: 'v1/exercises' | 'v2/randomquotes';
  params: URLSearchParams;
  timeoutMs: number;
};

/** Undefined means unconfigured. Valid JSON (including null) still needs endpoint-specific validation. */
export async function fetchApiNinjasJson({
  endpoint,
  params,
  timeoutMs,
  apiKey = process.env.API_NINJAS_API_KEY,
  fetcher = fetch,
}: ApiNinjasRequest): Promise<unknown> {
  const key = apiKey?.trim();
  if (!key) return undefined;

  const response = await fetcher(`https://api.api-ninjas.com/${endpoint}?${params}`, {
    method: 'GET',
    headers: { Accept: 'application/json', 'X-Api-Key': key },
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) throw new Error(`API Ninjas returned HTTP ${response.status}`);
  return response.json();
}
