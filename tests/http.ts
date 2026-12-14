/** Minimal in-process HTTP client for calling App Router route handlers with a cookie jar. */
type Handler = (req: Request, ctx: never) => Promise<Response>;

export class Client {
  cookies = new Map<string, string>();
  constructor(private origin = "http://localhost:3000") {}

  async call(handler: Handler, opts: { method?: string; path?: string; body?: unknown; params?: Record<string, string>; csrf?: boolean; headers?: Record<string, string> } = {}) {
    const method = opts.method ?? (opts.body === undefined ? "GET" : "POST");
    const headers = new Headers(opts.headers);
    headers.set("host", new URL(this.origin).host);
    headers.set("x-forwarded-for", "203.0.113.7");
    if (this.cookies.size) headers.set("cookie", [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "));
    if (opts.csrf !== false && this.cookies.has("palmar_csrf")) headers.set("x-csrf-token", this.cookies.get("palmar_csrf")!);
    let body: string | undefined;
    if (opts.body !== undefined) {
      body = JSON.stringify(opts.body);
      headers.set("content-type", "application/json");
      headers.set("content-length", String(Buffer.byteLength(body)));
      if (!headers.has("origin")) headers.set("origin", this.origin);
    }
    const req = new Request(`${this.origin}${opts.path ?? "/api/test"}`, { method, headers, body });
    const res = await handler(req, { params: Promise.resolve(opts.params ?? {}) } as never);
    for (const raw of res.headers.getSetCookie()) {
      const [pair] = raw.split(";");
      const [name, ...rest] = pair.split("=");
      const value = rest.join("=");
      if (value === "" || /max-age=0/i.test(raw) || /expires=thu, 01 jan 1970/i.test(raw)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const json = (await res.json().catch(() => null)) as { ok: boolean; data?: any; error?: { code: string; details?: any } } | null; // eslint-disable-line @typescript-eslint/no-explicit-any
    return { status: res.status, json, headers: res.headers };
  }
}
