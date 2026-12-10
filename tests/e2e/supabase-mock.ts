import type { BrowserContext, Page, Route } from "@playwright/test";

/** Must match VITE_SUPABASE_URL in playwright.config.ts. */
export const SUPABASE_URL = "https://mock.supabase.test";

interface User {
  id: string;
  email: string;
  password: string;
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
  "access-control-expose-headers": "*",
};

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

/**
 * A tiny in-memory Supabase (auth + the forge_state table) for end-to-end tests. Shared by every page or browser
 * context it is installed on, so two "phones" can sync through it.
 */
export class FakeSupabase {
  users = new Map<string, User>();
  rows = new Map<string, { state: unknown; version: number }>();
  private tokens = new Map<string, string>();
  private n = 0;
  offline = false;
  log: string[] = [];

  async install(target: Page | BrowserContext) {
    await target.route(`${SUPABASE_URL}/**`, (route) => this.handle(route));
  }

  addUser(email: string, password: string): User {
    const user = { id: `00000000-0000-4000-8000-${String(++this.n).padStart(12, "0")}`, email, password };
    this.users.set(email, user);
    return user;
  }

  rowFor(email: string) {
    const user = this.users.get(email);
    return user ? this.rows.get(user.id) : undefined;
  }

  private session(user: User) {
    const access = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, email: user.email, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })}.sig${++this.n}`;
    const refresh = `refresh-${user.id}-${this.n}`;
    this.tokens.set(access, user.id);
    this.tokens.set(refresh, user.id);
    return {
      access_token: access,
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: refresh,
      user: {
        id: user.id,
        aud: "authenticated",
        role: "authenticated",
        email: user.email,
        email_confirmed_at: new Date().toISOString(),
        app_metadata: { provider: "email", providers: ["email"] },
        user_metadata: {},
        identities: [{ id: user.id, user_id: user.id, provider: "email", identity_data: { email: user.email, sub: user.id } }],
        created_at: new Date().toISOString(),
      },
    };
  }

  private async handle(route: Route) {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (this.offline) return route.abort("internetdisconnected");
    this.log.push(`${method} ${url.pathname}${url.search}`);
    const json = (status: number, body: unknown) =>
      route.fulfill({ status, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(body) });
    const authError = (status: number, code: string, msg: string) => json(status, { code: status, error_code: code, msg });
    const body = (() => {
      try {
        return req.postDataJSON() as Record<string, unknown>;
      } catch {
        return {} as Record<string, unknown>;
      }
    })();

    if (url.pathname === "/auth/v1/signup" && method === "POST") {
      const email = String(body.email ?? "").toLowerCase();
      const password = String(body.password ?? "");
      if (this.users.has(email)) return authError(422, "user_already_exists", "User already registered");
      if (password.length < 8)
        return json(422, { code: 422, error_code: "weak_password", msg: "Password should be at least 8 characters.", weak_password: { reasons: ["length"] } });
      return json(200, this.session(this.addUser(email, password)));
    }
    if (url.pathname === "/auth/v1/token" && method === "POST") {
      if (url.searchParams.get("grant_type") === "password") {
        const user = this.users.get(String(body.email ?? "").toLowerCase());
        if (!user || user.password !== body.password) return authError(400, "invalid_credentials", "Invalid login credentials");
        return json(200, this.session(user));
      }
      const id = this.tokens.get(String(body.refresh_token ?? ""));
      const user = [...this.users.values()].find((u) => u.id === id);
      if (!user) return authError(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
      return json(200, this.session(user));
    }
    if (url.pathname === "/auth/v1/logout") return route.fulfill({ status: 204, headers: CORS });

    const token = (req.headers()["authorization"] ?? "").replace(/^Bearer /, "");
    const userId = this.tokens.get(token);
    if (url.pathname === "/auth/v1/user") {
      const user = [...this.users.values()].find((u) => u.id === userId);
      return user ? json(200, this.session(user).user) : authError(401, "bad_jwt", "invalid JWT");
    }
    if (url.pathname === "/rest/v1/forge_state") {
      if (!userId) return json(401, { code: "42501", message: "permission denied for table forge_state" });
      const filter = (name: string) => url.searchParams.get(name)?.replace(/^eq\./, "");
      const row = this.rows.get(userId);
      if (method === "POST") {
        if (body.user_id !== userId) return json(403, { code: "42501", message: 'new row violates row-level security policy for table "forge_state"' });
        if (row) return json(409, { code: "23505", message: 'duplicate key value violates unique constraint "forge_state_pkey"' });
        this.rows.set(userId, { state: body.state, version: Number(body.version ?? 1) });
        return route.fulfill({ status: 201, headers: CORS });
      }
      if (filter("user_id") !== userId) return json(200, []);
      if (method === "GET") return json(200, row ? [{ state: row.state, version: row.version }] : []);
      if (method === "PATCH") {
        if (!row || String(row.version) !== filter("version")) return json(200, []);
        this.rows.set(userId, { state: body.state, version: Number(body.version) });
        return json(200, [{ version: Number(body.version) }]);
      }
    }
    return json(404, { message: `No mock for ${method} ${url.pathname}` });
  }
}
