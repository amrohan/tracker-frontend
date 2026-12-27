import assert from "node:assert/strict";
import test from "node:test";

import {
  addGroup,
  addItemToGroup,
  checklistToSummaryText,
  computeChecklistProgress,
  computeGroupProgress,
  countUncheckedBefore,
  filterGroupItems,
  findFirstUnchecked,
  markUpToItem,
  parseChecklist,
  removeGroup,
  removeItem,
  toggleGroup,
  toggleItem,
} from "./checklist.utils.ts";

test("Lucifer scenario: 3 seasons with 26 episodes + 3 seasons with 12 episodes = 114 total", () => {
  let doc = parseChecklist(null);
  doc = addGroup(doc, "Season 1", 26);
  doc = addGroup(doc, "Season 2", 26);
  doc = addGroup(doc, "Season 3", 26);
  doc = addGroup(doc, "Season 4", 12);
  doc = addGroup(doc, "Season 5", 12);
  doc = addGroup(doc, "Season 6", 12);

  assert.equal(doc.groups.length, 6);
  assert.deepEqual(computeChecklistProgress(doc), {
    checked: 0,
    total: 114,
    percent: 0,
    groupCount: 6,
  });

  // Check entire Season 1 (26 episodes)
  const s1Id = doc.groups[0].id;
  doc = toggleGroup(doc, s1Id, true);
  assert.deepEqual(computeGroupProgress(doc.groups[0]), {
    checked: 26,
    total: 26,
    percent: 100,
    groupCount: 1,
  });
  assert.deepEqual(computeChecklistProgress(doc), {
    checked: 26,
    total: 114,
    percent: 23,
    groupCount: 6,
  });
  assert.equal(checklistToSummaryText(doc), "26/114 (23%)");

  // Next unchecked should be Season 2 Episode 1
  const next = findFirstUnchecked(doc);
  assert.equal(next?.group.title, "Season 2");
  assert.equal(next?.item.title, "Episode 1");

  // Filter watched vs unwatched on Season 2 after checking 1 episode
  const s2Id = doc.groups[1].id;
  const s2ep1Id = doc.groups[1].items[0].id;
  doc = toggleItem(doc, s2Id, s2ep1Id, true);
  assert.equal(filterGroupItems(doc.groups[1].items, "all").length, 26);
  assert.equal(filterGroupItems(doc.groups[1].items, "checked").length, 1);
  assert.equal(filterGroupItems(doc.groups[1].items, "unchecked").length, 25);
});

test("adding and removing items/groups keeps progress accurate", () => {
  let doc = addGroup(parseChecklist(null), "Season 1", 2);
  const g1 = doc.groups[0].id;
  doc = toggleItem(doc, g1, doc.groups[0].items[0].id, true);
  assert.equal(computeChecklistProgress(doc).percent, 50);

  doc = addItemToGroup(doc, g1, "Special Episode");
  assert.equal(computeChecklistProgress(doc).total, 3);
  assert.equal(computeChecklistProgress(doc).percent, 33);

  doc = removeItem(doc, g1, doc.groups[0].items[1].id);
  assert.equal(computeChecklistProgress(doc).total, 2);
  assert.equal(computeChecklistProgress(doc).percent, 50);

  doc = removeGroup(doc, g1);
  assert.deepEqual(computeChecklistProgress(doc), {
    checked: 0,
    total: 0,
    percent: 0,
    groupCount: 0,
  });
  assert.equal(checklistToSummaryText(doc), "—");
});

test("countUncheckedBefore and markUpToItem mark all earlier episodes in a season", () => {
  let doc = addGroup(parseChecklist(null), "Season 1", 10);
  const g1 = doc.groups[0].id;
  const ep8 = doc.groups[0].items[7];

  assert.equal(countUncheckedBefore(doc, g1, ep8.id), 7);
  assert.equal(countUncheckedBefore(doc, g1, doc.groups[0].items[0].id), 0);

  doc = toggleItem(doc, g1, doc.groups[0].items[1].id, true);
  assert.equal(countUncheckedBefore(doc, g1, ep8.id), 6);

  doc = markUpToItem(doc, g1, ep8.id);
  assert.deepEqual(computeGroupProgress(doc.groups[0]), {
    checked: 8,
    total: 10,
    percent: 80,
    groupCount: 1,
  });
  assert.equal(countUncheckedBefore(doc, g1, ep8.id), 0);
  assert.equal(findFirstUnchecked(doc)?.item.title, "Episode 9");
});
