import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("bearerAuth", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.API_KEYS = "good-key,other-key";
    process.env.AUTH_DISABLED = "false";
    process.env.LLM_PROVIDER = "stub";
    process.env.STORAGE_DRIVER = "json";
  });
  afterEach(() => {
    delete process.env.API_KEYS;
    delete process.env.AUTH_DISABLED;
  });

  async function appWithAuth() {
    const { bearerAuth } = await import("../src/server/auth.js");
    const app = express();
    app.use(express.json());
    app.use("/mcp", bearerAuth());
    app.post("/mcp", (_req, res) => res.json({ ok: true }));
    return app;
  }

  it("rejects missing token with 401", async () => {
    const app = await appWithAuth();
    const res = await request(app).post("/mcp").send({});
    expect(res.status).toBe(401);
    expect(res.headers["www-authenticate"]).toMatch(/Bearer/);
  });

  it("rejects bad token with 403", async () => {
    const app = await appWithAuth();
    const res = await request(app)
      .post("/mcp")
      .set("authorization", "Bearer wrong")
      .send({});
    expect(res.status).toBe(403);
  });

  it("accepts good token", async () => {
    const app = await appWithAuth();
    const res = await request(app)
      .post("/mcp")
      .set("authorization", "Bearer good-key")
      .send({});
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it("accepts a different token from the list", async () => {
    const app = await appWithAuth();
    const res = await request(app)
      .post("/mcp")
      .set("authorization", "Bearer other-key")
      .send({});
    expect(res.status).toBe(200);
  });

  it("returns 503 when no keys configured and auth not disabled", async () => {
    process.env.API_KEYS = "";
    const app = await appWithAuth();
    const res = await request(app)
      .post("/mcp")
      .set("authorization", "Bearer anything")
      .send({});
    expect(res.status).toBe(503);
  });

  it("bypasses when AUTH_DISABLED=true", async () => {
    process.env.API_KEYS = "";
    process.env.AUTH_DISABLED = "true";
    const app = await appWithAuth();
    const res = await request(app).post("/mcp").send({});
    expect(res.status).toBe(200);
  });
});
