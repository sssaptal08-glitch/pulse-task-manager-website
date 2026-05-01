import { 
  useGetDashboardStats, 
  useGetRecentActivity, 
  useGetUpcomingDeadlines, 
  useGetTeamWorkload 
} from "@workspace/api-client-react";
import { formatDistanceToNow, isPast } from "date-fns";
import { motion } from "framer-motion";
import { 
  CheckCircle2, 
  Clock, 
  FolderKanban, 
  Users, 
  Activity as ActivityIcon,
  AlertCircle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { SectionLoader } from "@/components/ui/loader";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } }
};

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: activity, isLoading: activityLoading } = useGetRecentActivity({ limit: 12 });
  const { data: upcoming, isLoading: upcomingLoading } = useGetUpcomingDeadlines({ limit: 10 });
  const { data: workload, isLoading: workloadLoading } = useGetTeamWorkload();

  if (statsLoading || activityLoading || upcomingLoading || workloadLoading) {
    return <SectionLoader />;
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-muted-foreground">Here's what's happening across your team.</p>
      </div>

      {stats && (
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <motion.div variants={itemVariants}>
            <Card className="hover-elevate">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Total Projects</CardTitle>
                <FolderKanban className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalProjects}</div>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={itemVariants}>
            <Card className="hover-elevate">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">My Open Tasks</CardTitle>
                <CheckCircle2 className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.myOpenTasks}</div>
                <p className="text-xs text-muted-foreground mt-1">Out of {stats.totalTasks} total tasks</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={itemVariants}>
            <Card className="hover-elevate">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
                <ActivityIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.completionRate.toFixed(0)}%</div>
                <Progress value={stats.completionRate} className="h-2 mt-2" />
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={itemVariants}>
            <Card className="hover-elevate">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium">Overdue Tasks</CardTitle>
                <AlertCircle className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">{stats.overdueCount}</div>
                <p className="text-xs text-muted-foreground mt-1">{stats.dueThisWeekCount} due this week</p>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Workload */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" /> Team Workload
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {workload?.map((entry) => (
                  <div key={entry.member.id} className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <Avatar className="h-6 w-6">
                          <AvatarImage src={entry.member.profileImageUrl || undefined} />
                          <AvatarFallback>{entry.member.firstName?.charAt(0) || "U"}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">
                          {entry.member.firstName} {entry.member.lastName}
                        </span>
                      </div>
                      <span className="text-muted-foreground">{entry.total} tasks</span>
                    </div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                      {entry.total > 0 && (
                        <>
                          <div 
                            style={{ width: `${(entry.done / entry.total) * 100}%` }} 
                            className="bg-green-500" 
                          />
                          <div 
                            style={{ width: `${(entry.inProgress / entry.total) * 100}%` }} 
                            className="bg-amber-400" 
                          />
                          <div 
                            style={{ width: `${(entry.todo / entry.total) * 100}%` }} 
                            className="bg-primary" 
                          />
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {workload?.length === 0 && (
                  <div className="text-sm text-muted-foreground text-center py-4">No team members found.</div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Upcoming Deadlines */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5 text-amber-500" /> Upcoming Deadlines
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {upcoming?.map((task) => {
                  const past = task.dueDate ? isPast(new Date(task.dueDate)) : false;
                  return (
                    <div key={task.id} className="flex items-start justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors">
                      <div className="space-y-1">
                        <p className="font-medium text-sm leading-none">{task.title}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <div 
                            className="w-2 h-2 rounded-full" 
                            style={{ backgroundColor: task.projectColor }} 
                          />
                          {task.projectName}
                        </div>
                      </div>
                      {task.dueDate && (
                        <Badge variant={past ? "destructive" : "secondary"} className="whitespace-nowrap">
                          {past ? "Overdue" : formatDistanceToNow(new Date(task.dueDate), { addSuffix: true })}
                        </Badge>
                      )}
                    </div>
                  );
                })}
                {upcoming?.length === 0 && (
                  <div className="text-sm text-muted-foreground text-center py-4">No upcoming deadlines.</div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-1">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-lg">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6 relative before:absolute before:inset-0 before:ml-4 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-border before:to-transparent">
                {activity?.map((entry) => (
                  <div key={entry.id} className="relative flex items-center gap-4">
                    <div className="absolute left-0 h-8 w-8 rounded-full border-4 border-card bg-primary/10 flex items-center justify-center">
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={entry.actor?.profileImageUrl || undefined} />
                        <AvatarFallback className="text-[10px]">{entry.actor?.firstName?.charAt(0) || "U"}</AvatarFallback>
                      </Avatar>
                    </div>
                    <div className="ml-10 space-y-1">
                      <p className="text-sm text-foreground leading-snug">
                        <span className="font-medium">{entry.actor?.firstName}</span> {entry.message}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                ))}
                {activity?.length === 0 && (
                  <div className="text-sm text-muted-foreground py-4 ml-10">No recent activity.</div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
