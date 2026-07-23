import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  CompleteTaskStep,
  CreateTask,
  DeleteTask,
  ListTasks,
  nextPendingStep,
  type CreateTaskInput,
  type Task,
  type TasksRepository,
} from "@seniorease/domain";
import { useEffect, useState } from "react";
import { Alert, FlatList, Pressable, Text, TextInput, View } from "react-native";
import { useAccessibility } from "../accessibility/useAccessibility";
import { FeedbackBanner } from "../components/FeedbackBanner";
import { apiFetch } from "../lib/api-client";

/** Formato como a API serializa datas em JSON — sempre string, nunca Date. */
type WireTask = Omit<Task, "createdAt" | "completedAt" | "reminderAt" | "steps"> & {
  createdAt: string;
  completedAt: string | null;
  reminderAt: string | null;
  steps: (Omit<Task["steps"][number], "completedAt"> & { completedAt: string | null })[];
};

function parseTask(raw: WireTask): Task {
  return {
    ...raw,
    createdAt: new Date(raw.createdAt),
    completedAt: raw.completedAt ? new Date(raw.completedAt) : null,
    reminderAt: raw.reminderAt ? new Date(raw.reminderAt) : null,
    steps: raw.steps.map((step) => ({ ...step, completedAt: step.completedAt ? new Date(step.completedAt) : null })),
  };
}

class HttpTasksRepository implements TasksRepository {
  constructor(private readonly token: string) {}

  async listByOwner(_ownerId: string) {
    const raw = await apiFetch<WireTask[]>("/tasks", { token: this.token });
    return raw.map(parseTask);
  }

  async create(input: CreateTaskInput) {
    const raw = await apiFetch<WireTask>("/tasks", { method: "POST", token: this.token, body: JSON.stringify(input) });
    return parseTask(raw);
  }

  async completeStep(taskId: string, stepId: string) {
    const raw = await apiFetch<WireTask>(`/tasks/${taskId}/steps/${stepId}/complete`, { method: "PATCH", token: this.token });
    return parseTask(raw);
  }

  async delete(taskId: string) {
    await apiFetch<void>(`/tasks/${taskId}`, { method: "DELETE", token: this.token });
  }
}

export function TasksScreen() {
  const { tokens, settings } = useAccessibility();
  const [repository, setRepository] = useState<HttpTasksRepository | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [stepInputs, setStepInputs] = useState<string[]>([""]);
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem("seniorease:token").then((token) => {
      if (!token) {
        setIsLoading(false);
        return;
      }
      const repo = new HttpTasksRepository(token);
      setRepository(repo);
      new ListTasks(repo)
        .execute("me")
        .then(setTasks)
        .finally(() => setIsLoading(false));
    });
  }, []);

  async function handleCreate() {
    if (!repository) return;
    setFormError(null);

    const cleanSteps = stepInputs.map((s) => s.trim()).filter(Boolean);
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
      const task = await new CreateTask(repository).execute({
        ownerId: "me",
        title: title.trim(),
        stepInstructions: cleanSteps,
        reminderAt: null,
      });
      setTasks((current) => [task, ...current]);
      setTitle("");
      setStepInputs([""]);
      setFeedback("Atividade criada com sucesso!");
    } catch {
      setFormError("Não foi possível criar a atividade. Tente novamente.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleCompleteStep(task: Task) {
    if (!repository) return;
    const step = nextPendingStep(task);
    if (!step) return;

    const updated = await new CompleteTaskStep(repository).execute(task.id, step.id);
    setTasks((current) => current.map((t) => (t.id === updated.id ? updated : t)));
    setFeedback(updated.status === "completed" ? `Tarefa "${updated.title}" concluída! Parabéns.` : "Passo concluído!");
  }

  function requestDelete(task: Task) {
    if (!settings.requireExtraConfirmation) {
      void confirmDelete(task);
      return;
    }
    Alert.alert("Excluir atividade", `Tem certeza que deseja excluir "${task.title}"? Essa ação não pode ser desfeita.`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Excluir", style: "destructive", onPress: () => confirmDelete(task) },
    ]);
  }

  async function confirmDelete(task: Task) {
    if (!repository) return;
    await new DeleteTask(repository).execute(task.id);
    setTasks((current) => current.filter((t) => t.id !== task.id));
    setFeedback(`Atividade "${task.title}" excluída.`);
  }

  const activeTasks = tasks.filter((t) => t.status !== "completed");
  const completedTasks = tasks
    .filter((t) => t.status === "completed")
    .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0));

  const inputStyle = {
    minHeight: tokens.minTouchTarget,
    borderWidth: 2,
    borderColor: tokens.border,
    borderRadius: 8,
    paddingHorizontal: tokens.spacing * 2,
    fontSize: tokens.fontSize,
    color: tokens.text,
  };

  return (
    <FlatList
      style={{ backgroundColor: tokens.background }}
      contentContainerStyle={{ padding: tokens.spacing * 3, gap: tokens.spacing * 2 }}
      data={activeTasks}
      keyExtractor={(task) => task.id}
      ListHeaderComponent={
        <View style={{ gap: tokens.spacing * 2, marginBottom: tokens.spacing * 2 }}>
          <Text style={{ fontSize: tokens.fontSize * 1.5, fontWeight: "700", color: tokens.text }}>Minhas Atividades</Text>

          {feedback && (
            <FeedbackBanner message={feedback} reinforced={settings.reinforcedFeedback} tokens={tokens} onDismiss={() => setFeedback(null)} />
          )}

          <View style={{ borderWidth: 2, borderColor: tokens.border, borderRadius: 8, padding: tokens.spacing * 2, gap: tokens.spacing }}>
            <Text style={{ fontSize: tokens.fontSize * 1.15, fontWeight: "600", color: tokens.text }}>Nova atividade</Text>
            <TextInput
              accessibilityLabel="Título da atividade"
              placeholder="Título"
              value={title}
              onChangeText={setTitle}
              style={inputStyle}
            />
            {stepInputs.map((step, index) => (
              <View key={index} style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  accessibilityLabel={`Etapa ${index + 1}`}
                  placeholder={`Etapa ${index + 1}`}
                  value={step}
                  onChangeText={(value) => setStepInputs((current) => current.map((s, i) => (i === index ? value : s)))}
                  style={[inputStyle, { flex: 1 }]}
                />
                {stepInputs.length > 1 && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setStepInputs((current) => current.filter((_, i) => i !== index))}
                    style={{ justifyContent: "center", paddingHorizontal: 8 }}
                  >
                    <Text style={{ color: tokens.primary, fontSize: tokens.fontSize }}>Remover</Text>
                  </Pressable>
                )}
              </View>
            ))}
            <Pressable accessibilityRole="button" onPress={() => setStepInputs((current) => [...current, ""])}>
              <Text style={{ color: tokens.primary, fontSize: tokens.fontSize }}>+ Adicionar etapa</Text>
            </Pressable>

            {formError && (
              <Text accessibilityRole="alert" style={{ color: "#b00020", fontSize: tokens.fontSize }}>
                {formError}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={handleCreate}
              disabled={isCreating}
              style={{ minHeight: tokens.minTouchTarget, backgroundColor: tokens.primary, borderRadius: 8, justifyContent: "center", alignItems: "center" }}
            >
              <Text style={{ color: tokens.primaryText, fontSize: tokens.fontSize, fontWeight: "600" }}>
                {isCreating ? "Criando..." : "Criar atividade"}
              </Text>
            </Pressable>
          </View>

          <Text style={{ fontSize: tokens.fontSize * 1.15, fontWeight: "600", color: tokens.text }}>Em andamento</Text>
          {isLoading && <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Carregando...</Text>}
          {!isLoading && activeTasks.length === 0 && (
            <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Nenhuma atividade em andamento. Crie uma acima.</Text>
          )}
        </View>
      }
      renderItem={({ item: task }) => {
        const next = nextPendingStep(task);
        const doneCount = task.steps.filter((s) => s.completedAt !== null).length;
        return (
          <View style={{ borderWidth: 2, borderColor: tokens.border, borderRadius: 8, padding: tokens.spacing * 2, gap: 4, marginBottom: tokens.spacing * 2 }}>
            <Text style={{ fontSize: tokens.fontSize * 1.1, fontWeight: "600", color: tokens.text }}>{task.title}</Text>
            <Text style={{ fontSize: tokens.fontSize, color: tokens.text }}>
              Passo {Math.min(doneCount + 1, task.steps.length)} de {task.steps.length}
            </Text>
            {next && <Text style={{ fontSize: tokens.fontSize, color: tokens.text }}>Próximo passo: {next.instruction}</Text>}
            <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => handleCompleteStep(task)}
                style={{ minHeight: tokens.minTouchTarget, flex: 1, backgroundColor: tokens.primary, borderRadius: 8, justifyContent: "center", alignItems: "center" }}
              >
                <Text style={{ color: tokens.primaryText, fontSize: tokens.fontSize, fontWeight: "600" }}>Concluir etapa</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => requestDelete(task)}
                style={{ minHeight: tokens.minTouchTarget, justifyContent: "center", paddingHorizontal: 16, borderWidth: 2, borderColor: tokens.border, borderRadius: 8 }}
              >
                <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Excluir</Text>
              </Pressable>
            </View>
          </View>
        );
      }}
      ListFooterComponent={
        <View style={{ marginTop: tokens.spacing * 2 }}>
          <Text style={{ fontSize: tokens.fontSize * 1.15, fontWeight: "600", color: tokens.text, marginBottom: tokens.spacing }}>
            Histórico de atividades concluídas
          </Text>
          {completedTasks.length === 0 && (
            <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Você ainda não concluiu nenhuma atividade.</Text>
          )}
          {completedTasks.map((task) => (
            <Text key={task.id} style={{ color: tokens.text, fontSize: tokens.fontSize, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: tokens.border }}>
              {task.title} — concluída em {task.completedAt?.toLocaleString("pt-BR")}
            </Text>
          ))}
        </View>
      }
    />
  );
}
