"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { WizardStep } from "./WizardLayout";

export interface WizardStepDefinition {
  id: string;
  label: string;
  description?: string;
  icon?: ReactNode;
}

/**
 * Step navigation for WizardLayout.
 * - Every step can be opened at any time; the rail never blocks.
 * - Continue validates the current step first, and saving validates every step.
 * `validateStep(id)` returns true when the step is valid (for react-hook-form: `() => trigger(paths)`).
 * `isStepComplete(id)` / `stepHasError(id)` feed the rail markers.
 */
export function useWizardSteps({ definitions, mode, validateStep, isStepComplete, stepHasError, prefilled = false }: {
  definitions: WizardStepDefinition[];
  mode: "create" | "edit";
  validateStep: (id: string) => boolean | Promise<boolean>;
  isStepComplete?: (id: string) => boolean;
  stepHasError?: (id: string) => boolean;
  /** Create mode: the form starts filled in (e.g. a copy), so steps count as done before they are opened. */
  prefilled?: boolean;
}) {
  const [activeStepId, setActiveStepId] = useState(definitions[0]?.id ?? "");
  const [visited, setVisited] = useState<string[]>(() => (definitions[0] ? [definitions[0].id] : []));
  const [passed, setPassed] = useState<string[]>([]);
  const [attempted, setAttempted] = useState<string[]>([]);
  const index = Math.max(0, definitions.findIndex((step) => step.id === activeStepId));

  const markAttempted = useCallback((id: string) => {
    setAttempted((current) => (current.includes(id) ? current : [...current, id]));
  }, []);

  const open = useCallback((id: string) => {
    setVisited((current) => (current.includes(id) ? current : [...current, id]));
    setActiveStepId(id);
  }, []);

  const next = useCallback(async () => {
    markAttempted(activeStepId);
    const ok = await validateStep(activeStepId);
    if (!ok) return false;
    setPassed((current) => (current.includes(activeStepId) ? current : [...current, activeStepId]));
    open(definitions[Math.min(index + 1, definitions.length - 1)].id);
    return true;
  }, [activeStepId, definitions, index, markAttempted, open, validateStep]);

  /** Validates every step in order and opens the first invalid one. Resolves true when all are valid. */
  const validateAll = useCallback(async () => {
    for (const step of definitions) {
      const ok = await validateStep(step.id);
      if (!ok) {
        markAttempted(step.id);
        open(step.id);
        return false;
      }
    }
    return true;
  }, [definitions, markAttempted, open, validateStep]);

  const goTo = useCallback((id: string) => {
    if (definitions.some((step) => step.id === id)) open(id);
  }, [definitions, open]);

  const steps: WizardStep[] = useMemo(() => definitions.map((step) => ({
    ...step,
    complete: (mode === "edit" || prefilled || visited.includes(step.id))
      && (isStepComplete ? isStepComplete(step.id) : passed.includes(step.id) && !stepHasError?.(step.id)),
    hasError: attempted.includes(step.id) && Boolean(stepHasError?.(step.id)),
  })), [attempted, definitions, isStepComplete, mode, passed, prefilled, stepHasError, visited]);

  return { steps, activeStepId, setActiveStepId: goTo, next, validateAll, isLast: index === definitions.length - 1, index, attempted };
}
