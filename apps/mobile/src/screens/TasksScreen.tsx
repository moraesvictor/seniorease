import AsyncStorage from "@react-native-async-storage/async-storage";
import { ListTasks, nextPendingStep, type CreateTaskInput, type Task, type TasksRepository } from "@seniorease/domain";
import { useEffect, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { useAccessibility } from "../accessibility/useAccessibility";
import { apiFetch } from "../lib/api-client";

class HttpTasksRepository implements TasksRepository {
  constructor(private readonly token: string) {}

  listByOwner(_ownerId: string) {
    return apiFetch<Task[]>("/tasks", { token: this.token });
  }

  create(input: CreateTaskInput) {
    return apiFetch<Task>("/tasks", { method: "POST", token: this.token, body: JSON.stringify(input) });
  }

  completeStep(taskId: string, stepId: string) {
    return apiFetch<Task>(`/tasks/${taskId}/steps/${stepId}/complete`, { method: "PATCH", token: this.token });
  }
}

export function TasksScreen() {
  const { tokens } = useAccessibility();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem("seniorease:token").then((token) => {
      if (!token) {
        setIsLoading(false);
        return;
      }
      const useCase = new ListTasks(new HttpTasksRepository(token));
      useCase
        .execute("me")
        .then(setTasks)
        .finally(() => setIsLoading(false));
    });
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: tokens.background, padding: tokens.spacing * 3 }}>
      <Text style={{ fontSize: tokens.fontSize * 1.5, fontWeight: "700", color: tokens.text, marginBottom: tokens.spacing * 2 }}>
        Minhas Atividades
      </Text>

      {isLoading && <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>Carregando...</Text>}
      {!isLoading && tasks.length === 0 && (
        <Text style={{ color: tokens.text, fontSize: tokens.fontSize }}>
          Você ainda não tem nenhuma atividade. Que tal criar a primeira?
        </Text>
      )}

      <FlatList
        data={tasks}
        keyExtractor={(task) => task.id}
        contentContainerStyle={{ gap: tokens.spacing * 2 }}
        renderItem={({ item: task }) => {
          const next = nextPendingStep(task);
          const doneCount = task.steps.filter((s) => s.completedAt !== null).length;
          return (
            <View style={{ borderWidth: 2, borderColor: tokens.border, borderRadius: 8, padding: tokens.spacing * 2 }}>
              <Text style={{ fontSize: tokens.fontSize * 1.1, fontWeight: "600", color: tokens.text }}>
                {task.title}
              </Text>
              <Text style={{ fontSize: tokens.fontSize, color: tokens.text }}>
                Passo {Math.min(doneCount + 1, task.steps.length)} de {task.steps.length}
                {task.status === "completed" && " — concluída! ✅"}
              </Text>
              {next && (
                <Text style={{ fontSize: tokens.fontSize, color: tokens.text }}>Próximo passo: {next.instruction}</Text>
              )}
            </View>
          );
        }}
      />
    </View>
  );
}
