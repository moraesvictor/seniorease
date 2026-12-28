"use client";

import type { Task } from "@seniorease/domain";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CheckCircleIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { createOrReplace } from "@/lib/attempt";
import { careClient } from "@/modules/care/care-client";
import { useCaredPerson } from "@/modules/care/family/family-context";
import { formatDateTime } from "@/modules/care/family/format";
import { ConfirmAction, ErrorNote, focusMainHeading, LoadError, PageTitle } from "@/modules/care/family/ui";
import { useLoaded } from "@/modules/care/family/use-loaded";
import { MomentField } from "@/modules/schedule/moment-field";
import { useTaskForm } from "@/modules/tasks/use-task-form";
import type { CreateTaskFields } from "@/modules/tasks/use-tasks";

function NewActivity({ onCreate }: { onCreate: (fields: CreateTaskFields) => Promise<unknown> }) {
  const form = useTaskForm(onCreate);
  return (
    <Card as="section" className="se-section" aria-labelledby="new-activity-heading">
      <h2 id="new-activity-heading">Nova atividade</h2>
      <form onSubmit={form.handleSubmit} className="se-form" noValidate>
        <Input label="Título" type="text" value={form.title} onChange={(event) => form.setTitle(event.target.value)} />
        <fieldset className="se-fieldset">
          <legend className="se-legend">Passos, um de cada vez</legend>
          <div className="se-stack">
            {form.stepInputs.map((step, index) => (
              <div key={index} className="se-step-row">
                <Input
                  label={`Passo ${index + 1}`}
                  type="text"
                  value={step}
                  onChange={(event) => form.updateStep(index, event.target.value)}
                />
                {form.stepInputs.length > 1 && (
                  <Button variant="secondary" aria-label={`Remover passo ${index + 1}`} onClick={() => form.removeStep(index)}>
                    Remover
                  </Button>
                )}
              </div>
            ))}
            <div className="se-actions">
              <Button variant="secondary" onClick={form.addStep}>
                <PlusIcon />
                Adicionar passo
              </Button>
            </div>
          </div>
        </fieldset>
        <MomentField
          legend="Data e hora (opcional)"
          hint="A data aparece junto da atividade. O celular ainda não avisa."
          value={form.reminder}
          onChange={form.changeReminder}
        />
        {form.formError && <ErrorNote>{form.formError}</ErrorNote>}
        <Button type="submit" disabled={form.isCreating}>
          {form.isCreating ? "Criando..." : "Criar atividade"}
        </Button>
      </form>
    </Card>
  );
}

function ActivityItem({ task, onRemove }: { task: Task; onRemove?: () => void }) {
  const doneCount = task.steps.filter((step) => step.completedAt).length;
  return (
    <Card as="li" className="se-section">
      <h3>{task.title}</h3>
      <p className="se-muted">
        {task.status === "completed" ? "Concluída" : `${doneCount} de ${task.steps.length} passos feitos`}
      </p>
      <ol className="fam-steps">
        {[...task.steps]
          .sort((a, b) => a.order - b.order)
          .map((step) => (
            <li key={step.id}>
              {step.instruction}
              {step.completedAt && (
                <span className="fam-step-done">
                  <CheckCircleIcon />
                  Feito
                </span>
              )}
            </li>
          ))}
      </ol>
      {task.reminderAt && <p>Para {formatDateTime(task.reminderAt)}</p>}
      {onRemove && (
        <div className="se-actions">
          <Button variant="danger-quiet" aria-label={`Excluir ${task.title}`} onClick={onRemove}>
            <TrashIcon />
            Excluir
          </Button>
        </div>
      )}
    </Card>
  );
}

export default function FamilyActivitiesPage() {
  const { person, canEdit, notify, explain } = useCaredPerson();
  const { data: tasks, setData: setTasks, error, reload } = useLoaded(careClient.tasks);
  const [toRemove, setToRemove] = useState<Task | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const cancelRemoval = useCallback(() => setToRemove(null), []);

  async function create({ title, stepInstructions, reminderAt, attemptId }: CreateTaskFields) {
    setActionError(null);
    try {
      const send = () =>
        careClient.createTask(person.personId, {
          title,
          stepInstructions,
          ...(reminderAt ? { reminderAt: reminderAt.toISOString() } : {}),
          attemptId,
        });
      const task = await createOrReplace(send, async (savedId) => {
        await careClient.removeTask(person.personId, savedId);
        return send();
      });
      setTasks((current) => [task, ...(current ?? []).filter(({ id }) => id !== task.id)]);
      notify("Atividade criada.");
    } catch (cause) {
      explain(cause);
      throw cause;
    }
  }

  async function remove(task: Task) {
    setToRemove(null);
    setActionError(null);
    try {
      await careClient.removeTask(person.personId, task.id);
      setTasks((current) => current?.filter(({ id }) => id !== task.id) ?? null);
      notify(`Atividade excluída: ${task.title}.`);
      focusMainHeading({ preventScroll: true });
    } catch (cause) {
      setActionError(explain(cause));
    }
  }

  const groups = [
    { id: "active", title: "Em andamento", items: tasks?.filter((task) => task.status !== "completed") ?? [] },
    { id: "completed", title: "Concluídas", items: tasks?.filter((task) => task.status === "completed") ?? [] },
  ];

  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Atividades de {person.name}</PageTitle>
        <p className="se-lead">
          {canEdit
            ? `Você organiza os passos. ${person.name} vê e marca o que já fez.`
            : "Só quem é responsável pode criar ou excluir atividades."}
        </p>
      </div>

      {error && <LoadError message={error} onRetry={reload} />}
      {actionError && <ErrorNote>{actionError}</ErrorNote>}
      {!tasks && !error && <Waiting label="Carregando atividades" shape="list" />}
      {tasks && canEdit && <NewActivity onCreate={create} />}
      {tasks?.length === 0 && <p>Nenhuma atividade cadastrada.</p>}

      {groups
        .filter(({ items }) => items.length > 0)
        .map(({ id, title, items }) => (
          <section key={id} className="se-section" aria-labelledby={`${id}-heading`}>
            <h2 id={`${id}-heading`}>{title}</h2>
            <ul className="se-list">
              {items.map((task) => (
                <ActivityItem key={task.id} task={task} onRemove={canEdit ? () => setToRemove(task) : undefined} />
              ))}
            </ul>
          </section>
        ))}

      {toRemove && (
        <ConfirmAction
          title="Excluir atividade"
          description={`Excluir "${toRemove.title}"? Não dá para desfazer.`}
          confirmLabel="Excluir"
          onConfirm={() => void remove(toRemove)}
          onCancel={cancelRemoval}
        />
      )}
    </PageContainer>
  );
}
