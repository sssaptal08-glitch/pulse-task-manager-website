import { Router, type IRouter } from "express";
import { db, usersTable, userProfilesTable } from "@workspace/db";
import { eq, asc, count } from "drizzle-orm";

const router: IRouter = Router();

export async function ensureProfile(userId: string) {
  const [existing] = await db
    .select()
    .from(userProfilesTable)
    .where(eq(userProfilesTable.userId, userId));

  if (existing) return existing;

  // First user becomes admin; everyone else defaults to member.
  const [{ value: profileCount }] = await db
    .select({ value: count() })
    .from(userProfilesTable);

  const role = profileCount === 0 ? "admin" : "member";

  const [created] = await db
    .insert(userProfilesTable)
    .values({ userId, role })
    .onConflictDoNothing()
    .returning();

  if (created) return created;

  const [refetched] = await db
    .select()
    .from(userProfilesTable)
    .where(eq(userProfilesTable.userId, userId));
  return refetched!;
}

router.get("/me", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const profile = await ensureProfile(req.user.id);
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  res.json({
    id: req.user.id,
    email: user?.email ?? req.user.email ?? null,
    firstName: user?.firstName ?? req.user.firstName ?? null,
    lastName: user?.lastName ?? req.user.lastName ?? null,
    profileImageUrl:
      user?.profileImageUrl ?? req.user.profileImageUrl ?? null,
    role: profile.role,
  });
});

router.get("/users", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const rows = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      firstName: usersTable.firstName,
      lastName: usersTable.lastName,
      profileImageUrl: usersTable.profileImageUrl,
      role: userProfilesTable.role,
    })
    .from(usersTable)
    .leftJoin(userProfilesTable, eq(userProfilesTable.userId, usersTable.id))
    .orderBy(asc(usersTable.firstName));

  res.json(
    rows.map((r) => ({
      id: r.id,
      email: r.email ?? null,
      firstName: r.firstName ?? null,
      lastName: r.lastName ?? null,
      profileImageUrl: r.profileImageUrl ?? null,
      role: r.role ?? "member",
    })),
  );
});

export default router;
