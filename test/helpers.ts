import { TassiClient, type TassiClientOptions } from "../src/client";

type Prepared = Response | Error;

/** Client whose fetch returns the prepared responses and records the requests. */
export function makeClient(prepared: Prepared[], options: Partial<TassiClientOptions> = {}) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const sleeps: number[] = [];
  const queue = [...prepared];
  const fakeFetch = (async (url: string | URL, init: RequestInit = {}) => {
    calls.push({ url: String(url), init });
    const next = queue.shift();
    if (!next) throw new Error("No response prepared");
    if (next instanceof Error) throw next;

    return next;
  }) as typeof fetch;

  const client = new TassiClient({
    apiKey: "tassi_sec_mkp_test",
    fetch: fakeFetch,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    ...options,
  });

  return { client, calls, sleeps };
}

export const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

export const header = (call: { init: RequestInit }, name: string) =>
  (call.init.headers as Record<string, string>)[name];

export const body = (call: { init: RequestInit }) => JSON.parse(String(call.init.body)) as unknown;
