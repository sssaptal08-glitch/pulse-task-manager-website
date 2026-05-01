import { Router, type IRouter } from "express";
import {
  db,
  projectsTable,
  tasksTable,
  taskCommentsTable,
  usersTable,
  userProfilesTable,
  activityTable,
} from "@workspace/db";
import { and, asc, desc, eq, sql, count } from "drizzle-orm";
import {
  CreateTaskBody,
  UpdateTaskBody,
  AddTaskCommentBody,
  GetTaskParams,
  UpdateTaskParams,
  DeleteTaskParams,
  ListTasksQueryParams,
  ListTaskCommentsParams,
  AddTaskCommentParams,
} from "@workspace/api-zod";
import { ensureProfile } from "./users";

const router: IRouter = Router();

async function isAdmin(userId: string): Promise<boolean> {
  const profile = await ensureProfile(userId);
  return profile.role === "admin";
}

async function loadTasks(filterId?: string, filters?: {
  projectId?: string;
  assigneeId?: string;
  status?: string;
  mine?: boolean;
  myUserId?: string;
}) {
  const wheres: ReturnType<typeof eq>[] = [];
  if (filterId) wheres.push(eq(tasksTable.id, filterId));
  if (filters?.projectId) wheres.push(eq(tasksTable.projectId, filters.projectId));
  if (filters?.assigneeId)
    wheres.push(eq(tasksTable.assigneeId, filters.assigneeId));
  if (filters?.status)
    wheres.push(eq(tasksTable.status, filters.status as "todo" | "in_progress" | "done"));
  if (filters?.mine && filters.myUserId)
    wheres.push(eq(tasksTable.assigneeId, filters.myUserId));

  const rows = await db
    .select({
      task: tasksTable,
      project: projectsTable,
      assignee: usersTable,
      assigneeRole: userProfilesTable.role,
    })
    .from(tasksTable)
    .innerJoin(projectsTable, eq(projectsTable.id, tasksTable.projectId))
    .leftJoin(usersTable, eq(usersTable.id, tasksTable.assigneeId))
    .leftJoin(
      userProfilesTable,
      eq(userProfilesTable.userId, tasksTable.assigneeId),
    )
    .where(wheres.length ? and(...wheres) : sql`true`)
    .orderBy(desc(tasksTable.updatedAt));

  if (rows.length === 0) return [];

  const taskIds = rows.map((r) => r.task.id);
  const commentCounts = await db
    .select({ taskId: taskCommentsTable.taskId, value: count() })
    .from(taskCommentsTable)
    .where(sql`${taskCommentsTable.taskId} = ANY(${taskIds})`)
    .groupBy(taskCommentsTable.taskId);

  const countMap = new Map<string, number>();
  for (const c of commentCounts) countMap.set(c.taskId, Number(c.value));

  return rows.map(({ task, project, assignee, assigneeRole }) => ({
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    projectId: task.projectId,
    projectName: project.name,
    projectColor: project.color,
    assigneeId: task.assigneeId,
    assignee: assignee
      ? {
          id: assignee.id,
          email: assignee.email ?? null,
          firstName: assignee.firstName ?? null,
          lastName: assignee.lastName ?? null,
          profileImageUrl: assignee.profileImageUrl ?? null,
          role: assigneeRole ?? "member",
        }
      : null,
    createdBy: task.createdBy,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    commentCount: countMap.get(task.id) ?? 0,
  }));
}

router.get("/tasks", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = ListTasksQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const tasks = await loadTasks(undefined, {
    projectId: parsed.data.projectId,
    assigneeId: parsed.data.assigneeId,
    status: parsed.data.status,
    mine: parsed.data.mine ?? false,
    myUserId: req.user.id,
  });
  res.json(tasks);
});

router.post("/tasks", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!(await isAdmin(req.user.id))) {
    res.status(403).json({ error: "Admins only" });
    return;
  }

  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { title, projectId, description, assigneeId, status, priority, dueDate } =
    parsed.data;

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, projectId));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const [created] = await db
    .insert(tasksTable)
    .values({
      title,
      description: description ?? null,
      status: status ?? "todo",
      priority: priority ?? "medium",
      projectId,
      assigneeId: assigneeId ?? null,
      createdBy: req.user.id,
      dueDate: dueDate ? new Date(dueDate) : null,
    })
    .returning();

  await db.insert(activityTable).values({
    kind: "task_created",
    message: `created task "${created!.title}"`,
    actorId: req.user.id,
    projectId,
    taskId: created!.id,
  });

  const [withDetails] = await loadTasks(created!.id);
  res.status(201).json(withDetails);
});

router.get("/tasks/:taskId", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const params = GetTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [task] = await loadTasks(params.data.taskId);
  if (!task) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  res.json(task);
});

router.patch("/tasks/:taskId", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const params = UpdateTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateTaskBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(tasksTable)
    .where(eq(tasksTable.id, params.data.taskId));

  if (!existing) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const admin = await isAdmin(req.user.id);
  const isAssignee = existing.assigneeId === req.user.id;

  // Members may only change status of tasks assigned to them.
  const onlyStatus =
    Object.keys(body.data).length === 1 && "status" in body.data;

  if (!admin && !(isAssignee && onlyStatus)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const updates: Record<string, unknown> = {};
  if (body.data.title !== undefined) updates.title = body.data.title;
  if (body.data.description !== undefined)
    updates.description = body.data.description;
  if (body.data.status !== undefined) {
    updates.status = body.data.status;
    updates.completedAt =
      body.data.status === "done" ? new Date() : null;
  }
  if (body.data.priority !== undefined) updates.priority = body.data.priority;
  if (body.data.assigneeId !== undefined)
    updates.assigneeId = body.data.assigneeId;
  if (body.data.dueDate !== undefined)
    updates.dueDate = body.data.dueDate ? new Date(body.data.dueDate) : null;

  if (Object.keys(updates).length > 0) {
    await db
      .update(tasksTable)
      .set(updates)
      .where(eq(tasksTable.id, params.data.taskId));

    if (body.data.status !== undefined && body.data.status !== existing.status) {
      await db.insert(activityTable).values({
        kind: "task_status_changed",
        message: `moved "${existing.title}" to ${body.data.status.replace("_", " ")}`,
        actorId: req.user.id,
        projectId: existing.projectId,
        taskId: existing.id,
      });
    }
  }

  const [updated] = await loadTasks(params.data.taskId);
  res.json(updated);
});

router.delete("/tasks/:taskId", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!(await isAdmin(req.user.id))) {
    res.status(403).json({ error: "Admins only" });
    return;
  }

  const params = DeleteTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(tasksTable)
    .where(eq(tasksTable.id, params.data.taskId))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  res.status(204).end();
});

router.get("/tasks/:taskId/comments", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const params = ListTaskCommentsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rows = await db
    .select({
      comment: taskCommentsTable,
      author: usersTable,
      authorRole: userProfilesTable.role,
    })
    .from(taskCommentsTable)
    .leftJoin(usersTable, eq(usersTable.id, taskCommentsTable.authorId))
    .leftJoin(
      userProfilesTable,
      eq(userProfilesTable.userId, taskCommentsTable.authorId),
    )
    .where(eq(taskCommentsTable.taskId, params.data.taskId))
    .orderBy(asc(taskCommentsTable.createdAt));

  res.json(
    rows.map(({ comment, author, authorRole }) => ({
      id: comment.id,
      taskId: comment.taskId,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
      author: author
        ? {
            id: author.id,
            email: author.email ?? null,
            firstName: author.firstName ?? null,
            lastName: author.lastName ?? null,
            profileImageUrl: author.profileImageUrl ?? null,
            role: authorRole ?? "member",
          }
        : null,
    })),
  );
});

router.post("/tasks/:taskId/comments", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const params = AddTaskCommentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = AddTaskCommentBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [task] = await db
    .select()
    .from(tasksTable)
    .where(eq(tasksTable.id, params.data.taskId));

  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  const [created] = await db
    .insert(taskCommentsTable)
    .values({
      taskId: params.data.taskId,
      authorId: req.user.id,
      body: body.data.body,
    })
    .returning();

  await db.insert(activityTable).values({
    kind: "comment_added",
    message: `commented on "${task.title}"`,
    actorId: req.user.id,
    projectId: task.projectId,
    taskId: task.id,
  });

  const [author] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));
  const profile = await ensureProfile(req.user.id);

  res.status(201).json({
    id: created!.id,
    taskId: created!.taskId,
    body: created!.body,
    createdAt: created!.createdAt.toISOString(),
    author: {
      id: req.user.id,
      email: author?.email ?? null,
      firstName: author?.firstName ?? null,
      lastName: author?.lastName ?? null,
      profileImageUrl: author?.profileImageUrl ?? null,
      role: profile.role,
    },
  });
});

export default router;
