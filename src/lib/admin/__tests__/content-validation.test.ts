import { describe, expect, it } from "vitest";
import {
  httpsUrl,
  parseBannerForm,
  parseLeagueForm,
  parseLinkForm,
  parseNewsForm,
  parseServerForm,
  parseStandingsForm,
  parseTeamForm,
  planTeamRefs,
  slugify,
} from "../content-validation";

const form = (o: Record<string, string>) => ({ get: (k: string) => (k in o ? o[k] : null) });
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";

describe("httpsUrl", () => {
  it("accepts https and rejects other schemes", () => {
    expect(httpsUrl("")).toBeNull();
    expect(httpsUrl("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png");
    expect(httpsUrl("http://example.com")).toBe(false);
    expect(httpsUrl("javascript:alert(1)")).toBe(false);
    expect(httpsUrl("not a url")).toBe(false);
  });
});

describe("slugify", () => {
  it("keeps Arabic letters and joins words with dashes", () => {
    expect(slugify("الزوراء يفوز 4-1 على الطلبة!")).toBe("الزوراء-يفوز-4-1-على-الطلبة");
  });
  it("strips tashkeel and tatweel", () => {
    expect(slugify("الـزَّوْراء")).toBe("الزوراء");
  });
  it("lowercases latin and trims dashes", () => {
    expect(slugify("  VAR — Decision  ")).toBe("var-decision");
  });
});

describe("parseLeagueForm", () => {
  it("parses a full league", () => {
    const r = parseLeagueForm(form({ name: "دوري نجوم العراق", priority: "10", slug: "Iraq-Stars-League", kind: "league", season: "2026-2027", is_active_present: "1", is_active: "on" }));
    expect(r.ok && r.data).toMatchObject({ slug: "iraq-stars-league", priority: 10, is_active: true, kind: "league" });
  });
  it("treats an unchecked active box as inactive only when the form has it", () => {
    const off = parseLeagueForm(form({ name: "كأس", is_active_present: "1" }));
    const missing = parseLeagueForm(form({ name: "كأس" }));
    expect(off.ok && off.data.is_active).toBe(false);
    expect(missing.ok && missing.data.is_active).toBe(true);
  });
  it("rejects bad slug, priority and kind", () => {
    const r = parseLeagueForm(form({ name: "x", slug: "دوري", priority: "0", kind: "friendly" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["kind", "name", "priority", "slug"]);
  });
});

describe("parseTeamForm", () => {
  it("uppercases short name and links league", () => {
    const r = parseTeamForm(form({ name: "الزوراء", short_name: "zwr", league_id: A }));
    expect(r.ok && r.data).toMatchObject({ short_name: "ZWR", league_id: A, logo_url: null });
  });
  it("rejects http logos", () => {
    const r = parseTeamForm(form({ name: "الزوراء", logo_url: "http://x.com/a.png" }));
    expect(r.ok).toBe(false);
  });
});

describe("parseNewsForm", () => {
  const body = "نص الخبر الكامل هنا وهو أطول من عشرين حرفاً بكثير.";
  it("generates slug from title and defaults publish time to now", () => {
    const now = new Date("2026-11-21T10:00:00Z");
    const r = parseNewsForm(form({ title: "الزوراء يكتسح الطلبة", body, is_published: "on" }), now);
    expect(r.ok && r.data).toMatchObject({ slug: "الزوراء-يكتسح-الطلبة", published_at: now.toISOString(), is_published: true, is_pinned: false });
  });
  it("converts a local publish time (Asia/Bahrain) to UTC", () => {
    const r = parseNewsForm(form({ title: "خبر مجدول للنشر", body, published_at: "2026-11-22T18:00" }));
    expect(r.ok && r.data.published_at).toBe("2026-11-22T15:00:00.000Z");
  });
  it("keeps drafts unpublished and validates links", () => {
    const r = parseNewsForm(form({ title: "قصير", body: "قصير", image_url: "ftp://x", match_id: "abc" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["body", "image_url", "match_id", "title"]);
  });
});

describe("parseBannerForm", () => {
  const base = { title: "راعي", slot: "home-top", image_url: "https://cdn.example.com/b.webp", is_active: "on" };
  it("parses an active banner", () => {
    const r = parseBannerForm(form(base));
    expect(r.ok && r.data).toMatchObject({ slot: "home-top", priority: 100, is_active: true, link_url: null });
  });
  it("rejects unknown slot and end before start", () => {
    const r = parseBannerForm(form({ ...base, slot: "footer", starts_at: "2026-12-01T00:00", ends_at: "2026-11-01T00:00" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["ends_at", "slot"]);
  });
});

describe("parseStandingsForm", () => {
  const row = (id: string, p: number, w: number, d: number, l: number, gf: number, ga: number, pts: number) => ({
    [`played_${id}`]: String(p),
    [`won_${id}`]: String(w),
    [`drawn_${id}`]: String(d),
    [`lost_${id}`]: String(l),
    [`goals_for_${id}`]: String(gf),
    [`goals_against_${id}`]: String(ga),
    [`points_${id}`]: String(pts),
  });

  it("ranks by points, goal difference, then goals for; skips empty rows", () => {
    const r = parseStandingsForm(form({ ...row(A, 3, 1, 1, 1, 4, 4, 4), ...row(B, 3, 1, 1, 1, 6, 3, 4), ...row(C, 0, 0, 0, 0, 0, 0, 0), [`played_${C}`]: "" }), [A, B, C]);
    expect(r.ok && r.data.map((x) => [x.team_id, x.position])).toEqual([
      [B, 1],
      [A, 2],
    ]);
  });
  it("requires won + drawn + lost = played", () => {
    const r = parseStandingsForm(form(row(A, 5, 1, 1, 1, 0, 0, 4)), [A]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[A]).toBeDefined();
  });
});

describe("parseServerForm", () => {
  const base = { match_id: A, label: "سيرفر 1 · الرئيسي", url: "https://cdn.example.com/live/master.m3u8", quality: "FHD", commentary: "تعليق عربي" };
  it("parses a server with defaults", () => {
    const r = parseServerForm(form(base));
    expect(r.ok && r.data).toMatchObject({ quality: "FHD", status: "stable", priority: 1, premium_only: false, commentary: "تعليق عربي" });
  });
  it("allows http only for localhost", () => {
    expect(parseServerForm(form({ ...base, url: "http://localhost:8080/live.m3u8" })).ok).toBe(true);
    expect(parseServerForm(form({ ...base, url: "http://cdn.example.com/live.m3u8" })).ok).toBe(false);
  });
  it("rejects bad quality, status and priority", () => {
    const r = parseServerForm(form({ ...base, quality: "4K", status: "ok", priority: "0" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["priority", "quality", "status"]);
  });
});

describe("parseTeamForm provider ids", () => {
  it("stores provider references only when the fields are present", () => {
    const withId = parseTeamForm(form({ name: "الزوراء", external_id: "2541", ninjas_id: "" }));
    expect(withId.ok && withId.data.refs).toEqual(["api-football:2541"]);
    const both = parseTeamForm(form({ name: "الهلال", external_id: "2932", ninjas_id: "Soccer-Al-Hilal" }));
    expect(both.ok && both.data.refs).toEqual(["api-football:2932", "api-ninjas:soccer-al-hilal"]);
    const cleared = parseTeamForm(form({ name: "الزوراء", external_id: "", ninjas_id: "" }));
    expect(cleared.ok && cleared.data.refs).toEqual([]);
    const absent = parseTeamForm(form({ name: "الزوراء" }));
    expect(absent.ok && "refs" in absent.data).toBe(false);
    expect(parseTeamForm(form({ name: "الزوراء", external_id: "abc" })).ok).toBe(false);
    expect(parseTeamForm(form({ name: "الزوراء", ninjas_id: "bad id!" })).ok).toBe(false);
  });
});

describe("planTeamRefs", () => {
  it("keeps the current primary reference when still wanted", () => {
    expect(planTeamRefs("api-ninjas:soccer-al-hilal", ["api-football:2932", "api-ninjas:soccer-al-hilal"])).toEqual({
      primary: "api-ninjas:soccer-al-hilal",
      extras: ["api-football:2932"],
    });
  });
  it("promotes the first wanted reference and clears when empty", () => {
    expect(planTeamRefs("api-football:1", ["api-football:2"])).toEqual({ primary: "api-football:2", extras: [] });
    expect(planTeamRefs("api-football:1", [])).toEqual({ primary: null, extras: [] });
  });
});

describe("parseLinkForm", () => {
  it("accepts https links with defaults", () => {
    const r = parseLinkForm(form({ platform: "telegram", label: "قناة تليجرام", url: "https://t.me/goalmood", is_active: "on" }));
    expect(r.ok && r.data).toMatchObject({ placement: "partners", sort: 100, is_active: true });
  });
  it("rejects unknown platforms and non-https links", () => {
    const r = parseLinkForm(form({ platform: "myspace", label: "x", url: "http://t.me/a" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["label", "platform", "url"]);
  });
});
