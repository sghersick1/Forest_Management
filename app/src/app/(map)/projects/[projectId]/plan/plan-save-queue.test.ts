import { afterEach, describe, expect, it, vi } from "vitest";
import { createPlanSaveQueue } from "./plan-save-queue";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("plan autosave", () => {
  it("debounces each feature independently and serializes newer edits behind an in-flight save", async () => {
    vi.useFakeTimers();
    let finishFirstSave!: () => void;
    const write = vi.fn().mockImplementationOnce(() => new Promise<void>((resolve) => {
      finishFirstSave = resolve;
    })).mockResolvedValue(undefined);
    const queue = createPlanSaveQueue(write, {});
    queue.restore();

    queue.stage("feature:a", ["initial"]);
    queue.stage("feature:a", ["first"]);
    await vi.advanceTimersByTimeAsync(700);
    queue.stage("feature:a", ["latest"]);
    queue.stage("feature:b", ["different feature"]);
    await vi.advanceTimersByTimeAsync(700);

    expect(write.mock.calls).toEqual([
      ["feature:a", ["first"]],
      ["feature:b", ["different feature"]],
    ]);
    expect(queue.getSnapshot().status).toBe("saving");

    finishFirstSave();
    expect(await queue.saveAll()).toBe(true);
    expect(write.mock.calls.at(-1)).toEqual(["feature:a", ["latest"]]);
    expect(queue.getSnapshot().status).toBe("saved");
  });

  it("recovers a failed save after leaving the workspace, then clears it on retry", async () => {
    const storage = new Map();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const write = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    const queue = createPlanSaveQueue(write, { "feature:a": [] }, "draft-key");
    queue.restore();
    queue.stage("feature:a", ["local change"]);
    expect(await queue.saveAll()).toBe(false);
    expect(queue.getSnapshot().status).toBe("error");
    queue.disconnect();

    const reopened = createPlanSaveQueue(write, { "feature:a": [] }, "draft-key");
    reopened.restore();
    expect(reopened.getSnapshot()).toMatchObject({
      status: "recovered",
      content: { "feature:a": ["local change"] },
    });
    expect(write).toHaveBeenCalledTimes(1);
    expect(await reopened.saveAll()).toBe(true);
    expect(storage.has("draft-key")).toBe(false);
  });
});
