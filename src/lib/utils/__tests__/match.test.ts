import { describe, expect, it } from "vitest";
import type { StreamServer } from "@/types/database";
import { commercialAllowed, goalMinute, isGoalType, isLive, isQuietPeriod, isUpgradeMoment, matchServers, phaseLabel, pickServer, scorerName } from "../match";

const srv = (id: string, over: Partial<StreamServer> = {}): StreamServer => ({
  id,
  label: `سيرفر ${id}`,
  url: `https://cdn.example.com/${id}.m3u8`,
  quality: "HD",
  commentary: "تعليق عربي",
  note: null,
  status: "stable",
  priority: 1,
  premium_only: false,
  ...over,
});

describe("قواعد «عدم الإزعاج»", () => {
  it("allows ads before kickoff, at halftime and after the whistle", () => {
    expect(commercialAllowed({ status: "scheduled", minute: null })).toBe(true);
    expect(commercialAllowed({ status: "halftime", minute: 45 })).toBe(true);
    expect(commercialAllowed({ status: "finished", minute: 90 })).toBe(true);
    expect(commercialAllowed({ status: "live", minute: 30 })).toBe(true);
  });
  it("blocks the last 10 minutes, stoppage time and extra time", () => {
    for (const minute of [80, 85, 90, 93, 105, 120]) expect(isQuietPeriod({ status: "live", minute })).toBe(true);
    expect(isQuietPeriod({ status: "live", minute: 79 })).toBe(false);
  });
  it("blocks first-half stoppage (minute held at 45) and penalties", () => {
    expect(isQuietPeriod({ status: "live", minute: 45 })).toBe(true);
    expect(isQuietPeriod({ status: "penalties", minute: 120 })).toBe(true);
  });
  it("shows the upgrade card only at halftime or after the final whistle", () => {
    expect(isUpgradeMoment("halftime")).toBe(true);
    expect(isUpgradeMoment("finished")).toBe(true);
    expect(isUpgradeMoment("live")).toBe(false);
    expect(isUpgradeMoment("penalties")).toBe(false);
  });
});

describe("المراحل", () => {
  it("labels phases by minute", () => {
    expect(phaseLabel({ status: "live", minute: 12 })).toBe("الشوط الأول");
    expect(phaseLabel({ status: "live", minute: 67 })).toBe("الشوط الثاني");
    expect(phaseLabel({ status: "live", minute: 93 })).toBe("الوقت بدل الضائع");
    expect(phaseLabel({ status: "halftime", minute: 45 })).toBe("بين الشوطين");
    expect(phaseLabel({ status: "scheduled", minute: null })).toBeNull();
  });
  it("treats penalties as live", () => {
    expect(isLive("penalties")).toBe(true);
  });
});

describe("السيرفرات", () => {
  it("falls back to the legacy stream_url as the main server", () => {
    const list = matchServers({ id: "m1", stream_url: "https://x.com/a.m3u8", servers: [] });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ label: "سيرفر 1 · الرئيسي", url: "https://x.com/a.m3u8" });
  });
  it("sorts registered servers by priority and ignores stream_url", () => {
    const list = matchServers({ id: "m1", stream_url: "https://x.com/a.m3u8", servers: [srv("b", { priority: 2 }), srv("a", { priority: 1 })] });
    expect(list.map((s) => s.id)).toEqual(["a", "b"]);
  });
  it("picks stable before busy, skips down, premium-only and tried servers", () => {
    const servers = [
      srv("1", { priority: 1, status: "busy" }),
      srv("2", { priority: 2 }),
      srv("3", { priority: 3, status: "down" }),
      srv("4", { priority: 4, premium_only: true }),
    ];
    expect(pickServer(servers, false)?.id).toBe("2");
    expect(pickServer(servers, false, ["2"])?.id).toBe("1");
    expect(pickServer(servers, false, ["1", "2"])).toBeNull();
    expect(pickServer(servers, true, ["1", "2"])?.id).toBe("4");
  });
});

describe("تنبيه الهدف", () => {
  it("recognises scoring events only", () => {
    expect(isGoalType("goal")).toBe(true);
    expect(isGoalType("own_goal")).toBe(true);
    expect(isGoalType("penalty_missed")).toBe(false);
    expect(isGoalType("yellow_card")).toBe(false);
  });
  it("formats minutes with stoppage time in latin digits", () => {
    expect(goalMinute(67)).toBe("67'");
    expect(goalMinute(90, 3)).toBe("90+3'");
  });
  it("hides placeholder scorer names", () => {
    expect(scorerName("—")).toBeNull();
    expect(scorerName("  ")).toBeNull();
    expect(scorerName("هيران أحمد")).toBe("هيران أحمد");
  });
});
