// 團隊共用工作進度 API
// 用團隊碼分開資料（伺服器只存團隊碼嘅 SHA-256，唔存原文），資料放 Netlify Blobs。
//   GET  /api/team          header x-team-code         → 讀團隊資料
//   POST /api/team          header x-team-code, JSON   → 改資料
//        { op: "set",  key, i, s?, na?, by }   改一項（s = 0–3，na = 唔適用）
//        { op: "bulk", key, s: [7 個數], by }   成期一齊改（全部完成／重設）
//        { op: "import", progress, progressX, by } 團隊未有資料時，上載手機現有進度
//   key：DSOA 用 "2026-11-22"；附加用 "2026-11-22#SAO" 或 "2026-11-22#AO"
import type { Config, Context } from "@netlify/functions"
import { getStore } from "@netlify/blobs"

const TASKS = 7
const KEY_RE = /^\d{4}-\d{2}-\d{2}(#(SAO|AO))?$/
const MAX_LOG = 300

type Cell = { s: number[]; na: boolean[]; who?: ({ by: string; at: number; s: number } | null)[] }
type Doc = { v: 1; progress: Record<string, Cell>; progressX: Record<string, Cell>; log: { at: number; by: string; key: string; i: number; s: number; na?: boolean }[]; updatedAt: number }

const empty = (): Doc => ({ v: 1, progress: {}, progressX: {}, log: [], updatedAt: 0 })
// 網站放咗喺 GitHub Pages，要准佢跨網域呼叫呢個 API
const ALLOWED_ORIGINS = ["https://nickhkhk.github.io", "https://hk-time-calculator.netlify.app"]
let corsOrigin = ""
const cors = (): Record<string, string> => corsOrigin ? {
  "access-control-allow-origin": corsOrigin, "vary": "Origin",
  "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type, x-team-code", "access-control-max-age": "86400"
} : {}
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors() } })

async function teamId(code: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("timecalc-team:" + code.trim().toLowerCase()))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("")
}
const cleanName = (x: unknown) => String(x ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 24) || "無名"
const bucketOf = (doc: Doc, key: string) => (key.includes("#") ? doc.progressX : doc.progress)
function cellOf(doc: Doc, key: string): Cell {
  const b = bucketOf(doc, key)
  const c = b[key] || { s: [], na: [], who: [] }
  c.s = Array.from({ length: TASKS }, (_, i) => Math.max(0, Math.min(3, Number(c.s?.[i]) || 0)))
  c.na = Array.from({ length: TASKS }, (_, i) => !!c.na?.[i])
  c.who = Array.from({ length: TASKS }, (_, i) => c.who?.[i] ?? null)
  b[key] = c
  return c
}
function cleanBucket(input: unknown, isX: boolean): Record<string, Cell> {
  const out: Record<string, Cell> = {}
  if (!input || typeof input !== "object") return out
  for (const [k, v] of Object.entries(input as Record<string, any>)) {
    if (!KEY_RE.test(k) || k.includes("#") !== isX || !v) continue
    out[k] = {
      s: Array.from({ length: TASKS }, (_, i) => Math.max(0, Math.min(3, Number(v.s?.[i]) || 0))),
      na: Array.from({ length: TASKS }, (_, i) => !!v.na?.[i]),
      who: Array.from({ length: TASKS }, () => null)
    }
  }
  return out
}

export default async (req: Request, context: Context) => {
  const origin = req.headers.get("origin") || ""
  corsOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ""
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors() })
  const code = req.headers.get("x-team-code") || ""
  if (code.trim().length < 6 || code.length > 64) return json({ error: "團隊碼要最少 6 個字" }, 400)
  const store = getStore({ name: "dsoa-teams", consistency: "strong" })
  const id = await teamId(code)

  if (req.method === "GET") {
    const got = await store.getWithMetadata(id, { type: "json" })
    return json({ doc: (got?.data as Doc) || empty() })
  }
  if (req.method !== "POST") return json({ error: "method" }, 405)

  let body: any
  try { body = await req.json() } catch { return json({ error: "bad json" }, 400) }
  const by = cleanName(body.by)

  for (let attempt = 0; attempt < 5; attempt++) {
    const got = await store.getWithMetadata(id, { type: "json" })
    const doc: Doc = (got?.data as Doc) || empty()
    const now = Date.now()

    if (body.op === "set") {
      const key = String(body.key || ""), i = Number(body.i)
      if (!KEY_RE.test(key) || !(i >= 0 && i < TASKS)) return json({ error: "bad key" }, 400)
      const c = cellOf(doc, key)
      if (body.s !== undefined) c.s[i] = Math.max(0, Math.min(3, Number(body.s) || 0))
      if (body.na !== undefined) c.na[i] = !!body.na
      c.who![i] = { by, at: now, s: c.s[i] }
      doc.log.unshift({ at: now, by, key, i, s: c.s[i], ...(body.na !== undefined ? { na: c.na[i] } : {}) })
    } else if (body.op === "bulk") {
      const key = String(body.key || "")
      if (!KEY_RE.test(key) || !Array.isArray(body.s)) return json({ error: "bad key" }, 400)
      const c = cellOf(doc, key)
      for (let i = 0; i < TASKS; i++) {
        const s = Math.max(0, Math.min(3, Number(body.s[i]) || 0))
        if (s !== c.s[i]) { c.s[i] = s; c.who![i] = { by, at: now, s } }
      }
      doc.log.unshift({ at: now, by, key, i: -1, s: Math.min(...c.s) })
    } else if (body.op === "import") {
      if (Object.keys(doc.progress).length || Object.keys(doc.progressX).length) return json({ error: "團隊已經有資料", doc }, 409)
      doc.progress = cleanBucket(body.progress, false)
      doc.progressX = cleanBucket(body.progressX, true)
      doc.log.unshift({ at: now, by, key: "*", i: -2, s: 0 })
    } else return json({ error: "bad op" }, 400)

    doc.log = doc.log.slice(0, MAX_LOG)
    doc.updatedAt = now
    const res = got?.etag ? await store.setJSON(id, doc, { onlyIfMatch: got.etag }) : await store.setJSON(id, doc, { onlyIfNew: true })
    if (res.modified) return json({ doc })
  }
  return json({ error: "太多人同時改緊，請再試" }, 409)
}

export const config: Config = {
  path: "/api/team",
  method: ["GET", "POST", "OPTIONS"],
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ["ip", "domain"] }
}
