import {
  isIngredientCategory,
  MAX_INGREDIENT_NAME_LENGTH,
} from "@/sanity/ingredientCategories";
import { barReadClient, getBarWriteClient } from "@/sanity/lib/barClient";
import { invalidateBarState } from "@/sanity/lib/barState";
import { isHostAuthed } from "@/sanity/lib/hostAuth";

import {
  findSameIngredient,
  ingredientId as idForName,
  slugify,
} from "../../../../../../scripts/lib/ingredients.mjs";
import {
  fail,
  isDocumentExistsError,
  ok,
  readJsonObject,
  trimmedString,
} from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ShelfEntry = { _id: string; name: string | null };

function readShelf() {
  return barReadClient.fetch<ShelfEntry[]>(
    `*[_type == "ingredient"]{ _id, name }`,
    {},
    { cache: "no-store" }
  );
}

/** Why this name can't be used, or null when it can. */
function nameProblem(name: string) {
  // The document id comes from the slug, so a name with no letters or numbers
  // has nothing to be saved under.
  if (!slugify(name)) return "Add a name.";
  if (name.length > MAX_INGREDIENT_NAME_LENGTH) {
    return `Keep the name to ${MAX_INGREDIENT_NAME_LENGTH} characters.`;
  }

  return null;
}

function alreadyOnShelf(entry: ShelfEntry) {
  return fail(`Already on the shelf as ${entry.name ?? "an unnamed item"}.`, 409);
}

/** Put a new ingredient on the shelf, in stock. */
export async function POST(request: Request) {
  if (!(await isHostAuthed())) return fail("Not signed in.", 401);

  const writeClient = getBarWriteClient();

  if (!writeClient) return fail("The bar isn't set up to change stock yet.", 500);

  const body = await readJsonObject(request);

  if (!body) return fail("Malformed request.", 400);

  const name = trimmedString(body.name);
  const category = body.category;
  const problem = nameProblem(name);

  if (problem) return fail(problem, 400);
  if (!isIngredientCategory(category)) return fail("Pick a category.", 400);

  try {
    const same = findSameIngredient(name, await readShelf());

    if (same) return alreadyOnShelf(same);

    const ingredientId = idForName(name);

    await writeClient.create({
      _id: ingredientId,
      _type: "ingredient",
      name,
      category,
      inStock: true,
    });

    return ok({ ingredientId }, 201);
  } catch (error) {
    // Two taps in the same instant both pass the check above.
    if (isDocumentExistsError(error)) {
      return fail("That's already on the shelf.", 409);
    }

    console.error("Failed to add ingredient", error);

    return fail("Couldn't add that. Try again.", 502);
  }
}

/** Flip an ingredient in or out of stock, or change its name or category. */
export async function PATCH(request: Request) {
  if (!(await isHostAuthed())) return fail("Not signed in.", 401);

  const writeClient = getBarWriteClient();

  if (!writeClient) return fail("The bar isn't set up to change stock yet.", 500);

  const body = await readJsonObject(request);

  if (!body) return fail("Malformed request.", 400);

  const ingredientId = trimmedString(body.ingredientId);
  const changes: { inStock?: boolean; name?: string; category?: string } = {};

  if (!ingredientId) return fail("Malformed request.", 400);

  if (body.inStock !== undefined) {
    if (typeof body.inStock !== "boolean") return fail("Malformed request.", 400);

    changes.inStock = body.inStock;
  }

  if (body.name !== undefined) {
    const name = trimmedString(body.name);
    const problem = nameProblem(name);

    if (problem) return fail(problem, 400);

    changes.name = name;
  }

  if (body.category !== undefined) {
    if (!isIngredientCategory(body.category)) return fail("Pick a category.", 400);

    changes.category = body.category;
  }

  if (Object.keys(changes).length === 0) return fail("Malformed request.", 400);

  try {
    const shelf = await readShelf();

    // The patch goes by raw document id, so confirm the id is an ingredient
    // first: a wrong one must miss, never write to some other document.
    if (!shelf.some((entry) => entry._id === ingredientId)) {
      return fail("No such ingredient.", 404);
    }

    if (changes.name !== undefined) {
      const same = findSameIngredient(
        changes.name,
        shelf.filter((entry) => entry._id !== ingredientId)
      );

      if (same) return alreadyOnShelf(same);
    }

    await writeClient.patch(ingredientId).set(changes).commit();

    // The menu is derived from stock, so a flip changes what /bar shows and the
    // guests' cached state has to go with it.
    invalidateBarState();

    return ok({ ingredientId, ...changes });
  } catch (error) {
    console.error("Failed to update ingredient", error);

    return fail("Couldn't update that. Try again.", 502);
  }
}
