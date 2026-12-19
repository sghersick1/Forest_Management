/*
 * Tests which resources an action shows, and how attach / search change that set.
 */

import { describe, expect, it } from "vitest";
import {
  linkedResourceIds,
  linksAfterAttach,
  linksAfterUnlink,
  filterLibraryBySearch,
  libraryItemsWithAttached,
  type ActionResourceLink,
  type LibraryResource,
} from "./action-resource-links";

const actionId = 8;
const otherActionId = 9;
const first = 101;
const second = 102;
const third = 103;

const links: ActionResourceLink[] = [
  { actionId, resourceId: second },
  { actionId: otherActionId, resourceId: first },
  { actionId, resourceId: first },
];

const library: LibraryResource[] = [
  { id: first, title: "Invasive species field guide" },
  { id: second, title: "Multiflora Rose" },
  { id: third, title: "Ohio State Non-Native Plant Control" },
];

describe("action resource links", () => {
  it("lists resource ids for one action and ignores other actions", () => {
    expect(linkedResourceIds(links, actionId)).toEqual([second, first]);
    expect(linkedResourceIds(links, otherActionId)).toEqual([first]);
    expect(linkedResourceIds(links, null)).toEqual([]);
    expect(linkedResourceIds([], actionId)).toEqual([]);
  });

  it("attaches a resource once and stays idempotent on a second attach", () => {
    const attached = linksAfterAttach([], actionId, first);
    expect(attached).toEqual([{ actionId, resourceId: first }]);
    expect(linksAfterAttach(attached, actionId, first)).toEqual(attached);
  });

  it("unlinks a resource from one action without touching other actions", () => {
    const next = linksAfterUnlink(links, actionId, first);
    expect(next).toEqual([
      { actionId, resourceId: second },
      { actionId: otherActionId, resourceId: first },
    ]);
    expect(linksAfterUnlink(next, actionId, third)).toEqual(next);
  });

  it("filters the library by title case-insensitively", () => {
    expect(filterLibraryBySearch(library, "rose").map((item) => item.id)).toEqual([second]);
    expect(filterLibraryBySearch(library, "STATE").map((item) => item.id)).toEqual([third]);
    expect(filterLibraryBySearch(library, "  ").map((item) => item.id)).toEqual([
      first,
      second,
      third,
    ]);
    expect(filterLibraryBySearch(library, "missing")).toEqual([]);
  });

  it("marks which library items are already attached to the action", () => {
    expect(libraryItemsWithAttached(library, links, actionId)).toEqual([
      { id: first, title: "Invasive species field guide", attached: true },
      { id: second, title: "Multiflora Rose", attached: true },
      { id: third, title: "Ohio State Non-Native Plant Control", attached: false },
    ]);
    expect(libraryItemsWithAttached(library, links, null).every((item) => !item.attached)).toBe(
      true,
    );
  });
});
