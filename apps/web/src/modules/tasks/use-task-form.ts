"use client";

import { useState, type FormEvent } from "react";
import type { CreateTaskFields } from "./use-tasks";

/** Estado do formulário "Nova atividade" — separado de `useTasks` porque é puramente da UI de criação, não do dado em si. */
export function useTaskForm(onCreate: (fields: CreateTaskFields) => Promise<unknown>) {
  const [title, setTitle] = useState("");
  const [stepInputs, setStepInputs] = useState<string[]>([""]);
  const [reminderAt, setReminderAt] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function updateStep(index: number, value: string) {
    setStepInputs((current) => current.map((s, i) => (i === index ? value : s)));
  }

  function removeStep(index: number) {
    setStepInputs((current) => current.filter((_, i) => i !== index));
  }

  function addStep() {
    setStepInputs((current) => [...current, ""]);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const cleanSteps = stepInputs.map((step) => step.trim()).filter(Boolean);
    if (title.trim().length === 0) {
      setFormError("Dê um título para a atividade.");
      return;
    }
    if (cleanSteps.length === 0) {
      setFormError("Adicione ao menos uma etapa.");
      return;
    }

    setIsCreating(true);
    try {
      await onCreate({ title: title.trim(), stepInstructions: cleanSteps, reminderAt: reminderAt ? new Date(reminderAt) : null });
      setTitle("");
      setStepInputs([""]);
      setReminderAt("");
    } catch {
      setFormError("Não foi possível criar a atividade. Tente novamente.");
    } finally {
      setIsCreating(false);
    }
  }

  return {
    title,
    setTitle,
    stepInputs,
    updateStep,
    removeStep,
    addStep,
    reminderAt,
    setReminderAt,
    isCreating,
    formError,
    handleSubmit,
  };
}
