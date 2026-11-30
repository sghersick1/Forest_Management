import { afterEach, describe, expect, it, vi } from "vitest";
import { createPlanSaveQueue } from "./plan-save-queue";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("plan autosave", () => {
  it("debounces each stand independently and serializes newer edits behind an in-flight save", async () => {
    vi.useFakeTimers();
    let finishFirstSave!: () => void;
    const write = vi.fn().mockImplementationOnce(() => new Promise<void>((resolve) => {
      finishFirstSave = resolve;
    })).mockResolvedValue(undefined);
    const queue = createPlanSaveQueue(write, {});
    queue.restore();

    queue.stage("stand:a", ["initial"]);
    queue.stage("stand:a", ["first"]);
    await vi.advanceTimersByTimeAsync(700);
    queue.stage("stand:a", ["latest"]);
    queue.stage("stand:b", ["different stand"]);
    await vi.advanceTimersByTimeAsync(700);

    expect(write.mock.calls).toEqual([
      ["stand:a", ["first"]],
      ["stand:b", ["different stand"]],
    ]);
    expect(queue.getSnapshot().status).toBe("saving");

    finishFirstSave();
    expect(await queue.saveAll()).toBe(true);
    expect(write.mock.calls.at(-1)).toEqual(["stand:a", ["latest"]]);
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
    const queue = createPlanSaveQueue(write, { "stand:a": [] }, "draft-key");
    queue.restore();
    queue.stage("stand:a", ["local change"]);
    expect(await queue.saveAll()).toBe(false);
    expect(queue.getSnapshot().status).toBe("error");
    queue.disconnect();

    const reopened = createPlanSaveQueue(write, { "stand:a": [] }, "draft-key");
    reopened.restore();
    expect(reopened.getSnapshot()).toMatchObject({
      status: "recovered",
      content: { "stand:a": ["local change"] },
    });
    expect(write).toHaveBeenCalledTimes(1);
    expect(await reopened.saveAll()).toBe(true);
    expect(storage.has("draft-key")).toBe(false);
  });
});
