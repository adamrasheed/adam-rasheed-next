// Run with: node --test scripts/lib/ingredients.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { buildIndex, findSameIngredient, resolveIngredient } from "./ingredients.mjs";

const shelf = [
  // Renamed in the Studio after it was created.
  { _id: "ingredient-woodford-reserve-bourbon", name: "Bourbon", category: "spirit" },
  // Created in the Studio, so the id is not derived from the name.
  { _id: "964b881f", name: "Hendricks Gin", category: "spirit" },
  { _id: "ingredient-oranges", name: "Oranges", category: "fresh" },
];
const resolve = (raw, entries = shelf) => resolveIngredient(raw, buildIndex(entries));

test("a renamed bottle resolves to its document by new name, old name, and alias", () => {
  for (const raw of ["Bourbon", "bourbon", "Woodford Reserve bourbon"]) {
    const { id, matched } = resolve(raw);
    assert.deepEqual({ raw, id, matched }, { raw, id: shelf[0]._id, matched: true });
  }
});

test("a bottle created in the Studio keeps its own id", () => {
  assert.equal(resolve("Hendricks Gin").id, "964b881f");
});

test("inventory entries with no _id still derive one from the name", () => {
  const inventory = [{ name: "Woodford Reserve bourbon", category: "spirit" }];
  assert.equal(resolve("bourbon", inventory).id, "ingredient-woodford-reserve-bourbon");
});

test("orange juice needs oranges, and is not an optional garnish", () => {
  const { id, optional } = resolve("orange juice");
  assert.deepEqual({ id, optional }, { id: "ingredient-oranges", optional: false });
});

test("an unknown bottle stays unmatched", () => {
  assert.equal(resolve("Cognac").matched, false);
});

test("a name already on the shelf is found through case, plurals, and a rename", () => {
  for (const raw of ["orange", "ORANGES", " Oranges "]) {
    assert.equal(findSameIngredient(raw, shelf)?.name, "Oranges", raw);
  }
  assert.equal(findSameIngredient("Woodford Reserve bourbon", shelf)?.name, "Bourbon");
});

test("a different bottle is not a duplicate, even when a recipe alias covers it", () => {
  for (const raw of ["Orange bitters", "Orange juice", "Gin"]) {
    assert.equal(findSameIngredient(raw, shelf), undefined, raw);
  }
});
