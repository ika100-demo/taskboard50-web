import { listTasks } from "@/lib/tasks/api";

import { createTaskAction } from "./actions";
import { TaskBoard } from "./_components/task-board";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const result = await listTasks();
  const initialTasks = result.ok ? result.tasks : null;

  return (
    <main id="main-content">
      <div className="section-head">
        <h1 className="section-title">Tasks</h1>
      </div>
      <TaskBoard initialTasks={initialTasks} save={createTaskAction} />
    </main>
  );
}
