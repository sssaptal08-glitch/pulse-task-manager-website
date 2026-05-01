import { Router, type IRouter } from "express";
import {
  db,
  projectsTable,
  projectMembersTable,
  tasksTable,
  usersTable,
  userProfilesTable,
  activityTable,
} from "@workspace/db";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import {
  CreateProjectBody,
  UpdateProjectBody,
  AddProjectMemberBody,
  GetProjectParams,
  UpdateProjectParams,
  DeleteProjectParams,
  AddProjectMemberParams,
  RemoveProjectMemberParams,
} from "@workspace/api-zod";
import { ensureProfile } from "./users";

const router: IRouter = Router();

async function isAdmin(userId: string): Promise<boolean> {
  const profile = await ensureProfile(userId);
  return profile.role === "admin";
}

async function loadProjects(filterId?: string) {
  const projects = await db
    .select()
    .from(projectsTable)
    .where(filterId ? eq(projectsTable.id, filterId) : sql`true`)
    .orderBy(desc(projectsTable.updatedAt));

  if (projects.length === 0) return [];

  const projectIds = projects.map((p) => p.id);

  const members = await db
    .select({
      projectId: projectMembersTable.projectId,
      id: usersTable.id,
      email: usersTable.email,
      firstName: usersTable.firstName,
      lastName: usersTable.lastName,
      profileImageUrl: usersTable.profileImageUrl,
      role: userProfilesTable.role,
    })
    .from(projectMembersTable)
    .innerJoin(usersTable, eq(usersTable.id, projectMembersTable.userId))
    .leftJoin(userProfilesTable, eq(userProfilesTable.userId, usersTable.id))
    .where(sql`${projectMembersTable.projectId} = ANY(${projectIds})`);

  const taskCounts = await db
    .select({
      projectId: tasksTable.projectId,
      total: count(),
      done: sql<number>`count(*) filter (where ${tasksTable.status} = 'done')`,
    })
    .from(tasksTable)
    .where(sql`${tasksTable.projectId} = ANY(${projectIds})`)
    .groupBy(tasksTable.projectId);

  const membersByProject = new Map<string, typeof members>();
  for (const m of members) {
    if (!membersByProject.has(m.projectId)) membersByProject.set(m.projectId, []);
    membersByProject.get(m.projectId)!.push(m);
  }

  const countsByProject = new Map<string, { total: number; done: number }>();
  for (const c of taskCounts) {
    countsByProject.set(c.projectId, {
      total: Number(c.total),
      done: Number(c.done),
    });
  }

  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    color: p.color,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    createdBy: p.createdBy,
    members: (membersByProject.get(p.id) ?? []).map((m) => ({
      id: m.id,
      email: m.email ?? null,
      firstName: m.firstName ?? null,
      lastName: m.lastName ?? null,
      profileImageUrl: m.profileImageUrl ?? null,
      role: m.role ?? "member",
    })),
    taskCount: countsByProject.get(p.id)?.total ?? 0,
    doneCount: countsByProject.get(p.id)?.done ?? 0,
  }));
}

router.get("/projects", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const projects = await loadProjects();
  res.json(projects);
});

router.post("/projects", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!(await isAdmin(req.user.id))) {
    res.status(403).json({ error: "Admins only" });
    return;
  }

  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, description, color, memberIds } = parsed.data;

  const [created] = await db
    .insert(projectsTable)
    .values({
      name,
      description: description ?? null,
      color: color ?? "#7C3AED",
      createdBy: req.user.id,
    })
    .returning();

  const memberSet = new Set(memberIds ?? []);
  memberSet.add(req.user.id);

  for (const userId of memberSet) {
    await db
      .insert(projectMembersTable)
      .values({ projectId: created!.id, userId })
      .onConflictDoNothing();
  }

  await db.insert(activityTable).values({
    kind: "project_created",
    message: `created project "${created!.name}"`,
    actorId: req.user.id,
    projectId: created!.id,
  });

  const [withMembers] = await loadProjects(created!.id);
  res.status(201).json(withMembers);
});

router.get("/projects/:projectId", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const params = GetProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [project] = await loadProjects(params.data.projectId);
  if (!project) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  res.json(project);
});

router.patch("/projects/:projectId", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!(await isAdmin(req.user.id))) {
    res.status(403).json({ error: "Admins only" });
    return;
  }

  const params = UpdateProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateProjectBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const updates: Record<string, unknown> = {};
  if (body.data.name !== undefined) updates.name = body.data.name;
  if (body.data.description !== undefined)
    updates.description = body.data.description;
  if (body.data.color !== undefined) updates.color = body.data.color;

  if (Object.keys(updates).length === 0) {
    const [project] = await loadProjects(params.data.projectId);
    if (!project) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(project);
    return;
  }

  const [updated] = await db
    .update(projectsTable)
    .set(updates)
    .where(eq(projectsTable.id, params.data.projectId))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const [project] = await loadProjects(updated.id);
  res.json(project);
});

router.delete("/projects/:projectId", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!(await isAdmin(req.user.id))) {
    res.status(403).json({ error: "Admins only" });
    return;
  }

  const params = DeleteProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(projectsTable)
    .where(eq(projectsTable.id, params.data.projectId))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  res.status(204).end();
});

router.post("/projects/:projectId/members", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!(await isAdmin(req.user.id))) {
    res.status(403).json({ error: "Admins only" });
    return;
  }

  const params = AddProjectMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = AddProjectMemberBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, params.data.projectId));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  await db
    .insert(projectMembersTable)
    .values({ projectId: params.data.projectId, userId: body.data.userId })
    .onConflictDoNothing();

  const [withMembers] = await loadProjects(params.data.projectId);
  res.json(withMembers);
});

router.delete("/projects/:projectId/members/:userId", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!(await isAdmin(req.user.id))) {
    res.status(403).json({ error: "Admins only" });
    return;
  }

  const params = RemoveProjectMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db
    .delete(projectMembersTable)
    .where(
      and(
        eq(projectMembersTable.projectId, params.data.projectId),
        eq(projectMembersTable.userId, params.data.userId),
      ),
    );

  res.status(204).end();
});

export default router;
