import { describe, expect, it, vi } from "vitest";
import { createWriteQueue } from "./write-queue";

describe("createWriteQueue", () => {
  it("runs writes one after another in the order they were queued", async () => {
    const queue = createWriteQueue();
    const order: string[] = [];
    let releaseFirst: () => void = () => undefined;

    void queue.enqueue(
      () =>
        new Promise<void>((resolve) => {
          releaseFirst = () => {
            order.push("first");
            resolve();
          };
        }),
    );
    void queue.enqueue(async () => {
      order.push("second");
    });

    await Promise.resolve();
    expect(order).toEqual([]);
    releaseFirst();
    await queue.idle();
    expect(order).toEqual(["first", "second"]);
  });

  it("reports a failed write and still runs the writes behind it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onError = vi.fn();
    const queue = createWriteQueue(onError);
    const failure = new Error("denied");
    const after = vi.fn(async () => undefined);

    void queue.enqueue(async () => {
      throw failure;
    });
    void queue.enqueue(after);
    await queue.idle();

    expect(onError).toHaveBeenCalledExactlyOnceWith(failure);
    expect(after).toHaveBeenCalledOnce();
  });

  it("idle waits for writes queued while it waits", async () => {
    const queue = createWriteQueue();
    const done: string[] = [];

    void queue.enqueue(async () => {
      void queue.enqueue(async () => {
        done.push("late");
      });
      done.push("early");
    });
    await queue.idle();

    expect(done).toEqual(["early", "late"]);
  });
});
