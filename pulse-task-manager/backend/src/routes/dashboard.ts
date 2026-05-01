import { Router, type IRouter } from "express";
import {
  db,
  projectsTable,
  tasksTable,
  usersTable,
  userProfilesTable,
  activityTable,
} from "@workspace/db";
import { and, asc, count, desc, eq, gt, isNotNull, lt, sql } from "drizzle-orm";
import {
  GetRecentActivityQueryParams,
  GetUpcomingDeadlinesQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/stats", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const now = new Date();
  const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    [{ value: totalProjects }],
    [{ value: totalTasks }],
    [{ value: todoCount }],
    [{ value: inProgressCount }],
    [{ value: doneCount }],
    [{ value: overdueCount }],
    [{ value: dueThisWeekCount }],
    [{ value: myOpenTasks }],
    [{ value: teamSize }],
  ] = await Promise.all([
    db.select({ value: count() }).from(projectsTable),
    db.select({ value: count() }).from(tasksTable),
    db
      .select({ value: count() })
      .from(tasksTable)
      .where(eq(tasksTable.status, "todo")),
    db
      .select({ value: count() })
      .from(tasksTable)
      .where(eq(tasksTable.status, "in_progress")),
    db
      .select({ value: count() })
      .from(tasksTable)
      .where(eq(tasksTable.status, "done")),
    db
      .select({ value: count() })
      .from(tasksTable)
      .where(
        and(
          isNotNull(tasksTable.dueDate),
          lt(tasksTable.dueDate, now),
          sql`${tasksTable.status} != 'done'`,
        ),
      ),
    db
      .select({ value: count() })
      .from(tasksTable)
      .where(
        and(
          isNotNull(tasksTable.dueDate),
          gt(tasksTable.dueDate, now),
          lt(tasksTable.dueDate, weekFromNow),
          sql`${tasksTable.status} != 'done'`,
        ),
      ),
    db
      .select({ value: count() })
      .from(tasksTable)
      .where(
        and(
          eq(tasksTable.assigneeId, req.user.id),
          sql`${tasksTable.status} != 'done'`,
        ),
      ),
    db.select({ value: count() }).from(usersTable),
  ]);

  const total = Number(totalTasks);
  const done = Number(doneCount);
  const completionRate = total === 0 ? 0 : Math.round((done / total) * 100);

  res.json({
    totalProjects: Number(totalProjects),
    totalTasks: total,
    todoCount: Number(todoCount),
    inProgressCount: Number(inProgressCount),
    doneCount: done,
    overdueCount: Number(overdueCount),
    dueThisWeekCount: Number(dueThisWeekCount),
    completionRate,
    myOpenTasks: Number(myOpenTasks),
    teamSize: Number(teamSize),
  });
});

router.get("/dashboard/activity", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = GetRecentActivityQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const limit = parsed.data.limit ?? 12;

  const rows = await db
    .select({
      activity: activityTable,
      actor: usersTable,
      actorRole: userProfilesTable.role,
    })
    .from(activityTable)
    .leftJoin(usersTable, eq(usersTable.id, activityTable.actorId))
    .leftJoin(
      userProfilesTable,
      eq(userProfilesTable.userId, activityTable.actorId),
    )
    .orderBy(desc(activityTable.createdAt))
    .limit(limit);

  res.json(
    rows.map(({ activity, actor, actorRole }) => ({
      id: activity.id,
      kind: activity.kind,
      message: activity.message,
      createdAt: activity.createdAt.toISOString(),
      actor: actor
        ? {
            id: actor.id,
            email: actor.email ?? null,
            firstName: actor.firstName ?? null,
            lastName: actor.lastName ?? null,
            profileImageUrl: actor.profileImageUrl ?? null,
            role: actorRole ?? "member",
          }
        : null,
      taskId: activity.taskId,
      projectId: activity.projectId,
    })),
  );
});

router.get("/dashboard/upcoming", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = GetUpcomingDeadlinesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const limit = parsed.data.limit ?? 10;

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
    .where(
      and(
        isNotNull(tasksTable.dueDate),
        sql`${tasksTable.status} != 'done'`,
      ),
    )
    .orderBy(asc(tasksTable.dueDate))
    .limit(limit);

  res.json(
    rows.map(({ task, project, assignee, assigneeRole }) => ({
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
      commentCount: 0,
    })),
  );
});

router.get("/dashboard/workload", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const users = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      firstName: usersTable.firstName,
      lastName: usersTable.lastName,
      profileImageUrl: usersTable.profileImageUrl,
      role: userProfilesTable.role,
    })
    .from(usersTable)
    .leftJoin(userProfilesTable, eq(userProfilesTable.userId, usersTable.id));

  const now = new Date();

  const counts = await db
    .select({
      assigneeId: tasksTable.assigneeId,
      todo: sql<number>`count(*) filter (where ${tasksTable.status} = 'todo')`,
      inProgress: sql<number>`count(*) filter (where ${tasksTable.status} = 'in_progress')`,
      done: sql<number>`count(*) filter (where ${tasksTable.status} = 'done')`,
      overdue: sql<number>`count(*) filter (where ${tasksTable.dueDate} is not null and ${tasksTable.dueDate} < now() and ${tasksTable.status} != 'done')`,
      total: count(),
    })
    .from(tasksTable)
    .where(isNotNull(tasksTable.assigneeId))
    .groupBy(tasksTable.assigneeId);

  const countMap = new Map<string, (typeof counts)[number]>();
  for (const c of counts) if (c.assigneeId) countMap.set(c.assigneeId, c);

  const results = users.map((u) => {
    const c = countMap.get(u.id);
    return {
      member: {
        id: u.id,
        email: u.email ?? null,
        firstName: u.firstName ?? null,
        lastName: u.lastName ?? null,
        profileImageUrl: u.profileImageUrl ?? null,
        role: u.role ?? "member",
      },
      todo: Number(c?.todo ?? 0),
      inProgress: Number(c?.inProgress ?? 0),
      done: Number(c?.done ?? 0),
      overdue: Number(c?.overdue ?? 0),
      total: Number(c?.total ?? 0),
    };
  });

  results.sort((a, b) => b.total - a.total);
  res.json(results);
});

export default router;
