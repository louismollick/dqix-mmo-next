/** Check the session at startup or after a failed connection. An outage
 * must not sign anyone out or take a seat away from another device. */
export function reconnect(
  hero: string | null,
  delay: () => number,
  finish: (result: "ready" | "signin" | "missing", build: string | null) => void,
  page: Pick<Document, "hidden" | "addEventListener" | "removeEventListener"> = document,
  probe: (signal: AbortSignal) => Promise<Response> = (signal) =>
    fetch("/api/heroes", { cache: "no-store", signal }),
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: AbortController | undefined;
  let stopped = false;

  function stop() {
    stopped = true;
    pending?.abort();
    clearTimeout(timer);
    page.removeEventListener("visibilitychange", schedule);
  }
  async function check() {
    timer = undefined;
    if (stopped || page.hidden) return;
    const request = new AbortController();
    pending = request;
    const timeout = setTimeout(() => request.abort(), 5000);
    let build: string | null = null;
    let result: Parameters<typeof finish>[0] | undefined;
    try {
      const response = await probe(request.signal);
      if (response.status === 401) result = "signin";
      else if (response.ok) {
        build = response.headers.get("X-Client-Build");
        const heroes: unknown = await response.json();
        if (Array.isArray(heroes))
          result = hero === null || heroes.some((row) => row?.id === hero) ? "ready" : "missing";
      }
    } catch {
      // A server restart or network outage can outlast the first retries.
    } finally {
      clearTimeout(timeout);
      pending = undefined;
    }
    if (stopped || page.hidden) return;
    if (request.signal.aborted || !result) return schedule();
    stop();
    finish(result, build);
  }
  function schedule() {
    if (stopped || pending || timer !== undefined || page.hidden) return;
    timer = setTimeout(check, delay());
  }
  page.addEventListener("visibilitychange", schedule);
  schedule();
  return stop;
}
