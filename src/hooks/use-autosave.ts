"use client";

import { useEffect, useMemo, useRef } from "react";
import type { UseFormReturn } from "react-hook-form";
import { debounce } from "lodash";

export function useAutosave<T extends Record<string, any>>(
  form: UseFormReturn<T>,
  storageKey: string,
  defaultValues: T,
  onSave?: (data: T) => Promise<void> | void,
  skipInitialLoad = false
) {
  const { watch, reset, formState: { isDirty } } = form;
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  const debouncedSave = useMemo(
    () =>
      debounce(async (data: T) => {
        try {
          const dataToSave = JSON.stringify(data);
          localStorage.setItem(storageKey, dataToSave);

          if (onSaveRef.current) {
            await onSaveRef.current(data);
          }
        } catch (error) {
          console.error("Error saving to localStorage", error);
        }
      }, 1000),
    [storageKey]
  );

  useEffect(() => {
    return () => {
      debouncedSave.cancel();
    };
  }, [debouncedSave]);

  // Load from localStorage on initial mount only when no active server resume is loaded
  useEffect(() => {
    if (skipInitialLoad) return;
    try {
      const savedData = localStorage.getItem(storageKey);
      if (savedData) {
        const parsedData = JSON.parse(savedData);
        const mergedData = { ...defaultValues, ...parsedData };
        reset(mergedData, { keepDefaultValues: true });
      }
    } catch (error) {
      console.error("Error loading from localStorage", error);
      reset(defaultValues);
    }
  }, [storageKey, reset, defaultValues, skipInitialLoad]);

  // Watch for form changes and trigger the debounced save
  useEffect(() => {
    if (!isDirty) return;

    const subscription = watch((value) => {
      debouncedSave(value as T);
    });
    return () => subscription.unsubscribe();
  }, [watch, debouncedSave, isDirty]);

  return;
}
