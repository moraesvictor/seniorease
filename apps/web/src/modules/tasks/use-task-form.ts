"use client";

import { useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api-client";
import { newAttemptId } from "@/lib/attempt";
import { NO_MOMENT, readMoment, type Moment } from "@/modules/schedule/moment";
import type { CreateTaskFields } from "./use-tasks";

/** Estado do formulário "Nova atividade" — separado de `useTasks` porque é puramente da UI de criação, não do dado em si. */
export function useTaskForm(onCreate: (fields: CreateTaskFields) => Promise<unknown>) {
  const [attemptId, setAttemptId] = useState(newAttemptId);
  const [title, setTitle] = useState("");
  const [stepInputs, setStepInputs] = useState<string[]>([""]);
  const [reminder, setReminder] = useState(NO_MOMENT);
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

  function changeReminder(changes: Partial<Moment>) {
    setReminder((current) => ({ ...current, ...changes }));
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

    const reading = readMoment(reminder);
    if ("problem" in reading) {
      setFormError(reading.problem);
      return;
    }

    setIsCreating(true);
    try {
      await onCreate({ title: title.trim(), stepInstructions: cleanSteps, reminderAt: reading.reminderAt, attemptId });
      setAttemptId(newAttemptId());
      setTitle("");
      setStepInputs([""]);
      setReminder(NO_MOMENT);
    } catch (failure) {
      setFormError(
        failure instanceof ApiError && failure.status === 409
          ? failure.message
          : "Não foi possível criar a atividade. Tente novamente.",
      );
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
    reminder,
    changeReminder,
    isCreating,
    formError,
    handleSubmit,
  };
}
