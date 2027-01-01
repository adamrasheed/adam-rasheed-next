"use client";

import { useEffect, useId, useRef, useState } from "react";

import {
  INGREDIENT_CATEGORIES,
  isIngredientCategory,
  MAX_INGREDIENT_NAME_LENGTH,
} from "@/sanity/ingredientCategories";

type IngredientFormProps = {
  title: string;
  submitLabel: string;
  initialName?: string;
  initialCategory?: string;
  /** Shown once the name differs from the one it started with. */
  renameNote?: string;
  /** Resolves to an error message, or null once it saved. */
  onSave: (name: string, category: string) => Promise<string | null>;
  onCancel: () => void;
};

export default function IngredientForm({
  title,
  submitLabel,
  initialName = "",
  initialCategory = "",
  renameNote,
  onSave,
  onCancel,
}: IngredientFormProps) {
  const id = useId();
  const nameInput = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(initialName);
  // A category the schema doesn't know has no option to select, so it starts
  // blank and has to be picked.
  const [category, setCategory] = useState(
    isIngredientCategory(initialCategory) ? initialCategory : ""
  );
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    nameInput.current?.focus();
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    const trimmed = name.trim();

    setNameError(trimmed ? null : "Add a name.");
    setCategoryError(category ? null : "Pick a category.");
    setSaveError(null);

    if (!trimmed || !category) return;

    setBusy(true);

    const problem = await onSave(trimmed, category);

    // On success the parent has already taken this form down.
    if (problem) {
      setSaveError(problem);
      setBusy(false);
    }
  }

  const renamed = name.trim() !== "" && name.trim() !== initialName;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label={title}
      className="grid gap-3 border border-slate-300 dark:border-slate-700 p-4"
    >
      <div>
        <label htmlFor={`${id}-name`}>Name</label>
        <input
          id={`${id}-name`}
          ref={nameInput}
          type="text"
          maxLength={MAX_INGREDIENT_NAME_LENGTH}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={nameError !== null}
          aria-describedby={
            nameError
              ? `${id}-name-error`
              : renamed && renameNote
                ? `${id}-name-note`
                : undefined
          }
          autoComplete="off"
        />
        {nameError && (
          <p
            id={`${id}-name-error`}
            role="alert"
            className="text-sm font-bold mt-1"
          >
            {nameError}
          </p>
        )}
        {renamed && renameNote && (
          <p id={`${id}-name-note`} className="text-xs text-gray-500 mt-1">
            {renameNote}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={`${id}-category`}>Category</label>
        <select
          id={`${id}-category`}
          className="block w-full text-base p-2 border border-slate-400"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-invalid={categoryError !== null}
          aria-describedby={categoryError ? `${id}-category-error` : undefined}
        >
          <option value="" disabled>
            Pick one
          </option>
          {INGREDIENT_CATEGORIES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.title}
            </option>
          ))}
        </select>
        {categoryError && (
          <p
            id={`${id}-category-error`}
            role="alert"
            className="text-sm font-bold mt-1"
          >
            {categoryError}
          </p>
        )}
      </div>

      {saveError && (
        <p role="alert" className="text-sm font-bold">
          {saveError}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn w-full py-3 text-center"
          disabled={busy}
          onClick={onCancel}
        >
          Never mind
        </button>
        <button
          type="submit"
          className="btn primary w-full py-3 text-center"
          disabled={busy}
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
