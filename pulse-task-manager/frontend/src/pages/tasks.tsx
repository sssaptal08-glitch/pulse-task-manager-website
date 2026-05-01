import { useState } from "react";
import { 
  useListTasks, 
  useListProjects, 
  useListUsers,
  useGetMyProfile
} from "@workspace/api-client-react";
import { formatDistanceToNow, isPast, format } from "date-fns";
import { motion } from "framer-motion";
import { Plus, CheckCircle2, Clock, Circle, Filter, ListTodo } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { SectionLoader } from "@/components/ui/loader";
import { CreateTaskDialog } from "@/components/CreateTaskDialog";
import { TaskDetailDialog } from "@/components/TaskDetailDialog";
import { TaskStatus } from "@workspace/api-client-react";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0 }
};

interface TasksProps {
  mineOnly?: boolean;
}

export default function Tasks({ mineOnly = false }: TasksProps) {
  const [projectId, setProjectId] = useState<string | undefined>();
  const [assigneeId, setAssigneeId] = useState<string | undefined>();
  const [status, setStatus] = useState<TaskStatus | undefined>();
  const [localMineOnly, setLocalMineOnly] = useState(mineOnly);
  
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const { data: profile } = useGetMyProfile();
  const { data: projects } = useListProjects();
  const { data: users } = useListUsers();
  
  const { data: tasks, isLoading } = useListTasks({
    projectId,
    assigneeId: localMineOnly ? profile?.id : assigneeId,
    status,
    mine: localMineOnly ? true : undefined
  });

  const isAdmin = profile?.role === "admin";

  const getStatusIcon = (s: TaskStatus) => {
    switch (s) {
      case "done": return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "in_progress": return <Clock className="h-4 w-4 text-amber-500" />;
      case "todo": return <Circle className="h-4 w-4 text-primary" />;
      default: return <Circle className="h-4 w-4 text-primary" />;
    }
  };

  const getStatusText = (s: TaskStatus) => {
    switch (s) {
      case "done": return "Done";
      case "in_progress": return "In Progress";
      case "todo": return "To Do";
      default: return s;
    }
  };

  const getPriorityColor = (p: string) => {
    switch(p) {
      case "high": return "text-destructive border-destructive/20 bg-destructive/10";
      case "medium": return "text-amber-600 border-amber-500/20 bg-amber-500/10";
      case "low": return "text-green-600 border-green-500/20 bg-green-500/10";
      default: return "text-muted-foreground border-border bg-muted";
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            {mineOnly ? "My Tasks" : "All Tasks"}
          </h1>
          <p className="text-muted-foreground">Track and manage tasks across all your projects.</p>
        </div>
        {isAdmin && (
          <Button onClick={() => setCreateTaskOpen(true)} className="shrink-0 rounded-full h-11 px-6 shadow-md hover:shadow-lg transition-all">
            <Plus className="mr-2 h-4 w-4" /> New Task
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 bg-card border p-4 rounded-xl shadow-sm">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground border-r pr-4">
          <Filter className="h-4 w-4" /> Filters
        </div>
        
        <div className="flex items-center gap-4 flex-1">
          <Select value={projectId || "all"} onValueChange={(v) => setProjectId(v === "all" ? undefined : v)}>
            <SelectTrigger className="w-[160px] h-9">
              <SelectValue placeholder="Project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects?.map(p => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {!mineOnly && (
            <Select value={assigneeId || "all"} onValueChange={(v) => setAssigneeId(v === "all" ? undefined : v)} disabled={localMineOnly}>
              <SelectTrigger className="w-[160px] h-9">
                <SelectValue placeholder="Assignee" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Assignees</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {users?.map(u => (
                  <SelectItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={status || "all"} onValueChange={(v) => setStatus(v === "all" ? undefined : v as TaskStatus)}>
            <SelectTrigger className="w-[160px] h-9">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="done">Done</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {!mineOnly && (
          <div className="flex items-center gap-2 pl-4 border-l">
            <Switch 
              id="mine-only" 
              checked={localMineOnly} 
              onCheckedChange={setLocalMineOnly} 
            />
            <Label htmlFor="mine-only" className="cursor-pointer">Mine Only</Label>
          </div>
        )}
      </div>

      {isLoading ? (
        <SectionLoader />
      ) : tasks && tasks.length > 0 ? (
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="flex flex-col gap-3"
        >
          {tasks.map(task => {
            const isOverdue = task.dueDate ? isPast(new Date(task.dueDate)) && task.status !== "done" : false;
            
            return (
              <motion.div 
                key={task.id} 
                variants={itemVariants}
                className="bg-card border rounded-xl p-4 flex flex-col sm:flex-row gap-4 sm:items-center justify-between hover-elevate cursor-pointer group transition-all duration-200"
                onClick={() => setSelectedTaskId(task.id)}
              >
                <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0">
                  <div className="mt-1 sm:mt-0 shrink-0">
                    {getStatusIcon(task.status)}
                  </div>
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                      {task.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: task.projectColor }} />
                        <span className="truncate max-w-[120px]">{task.projectName}</span>
                      </div>
                      <span className="hidden sm:inline text-muted-foreground/30">•</span>
                      <span>{getStatusText(task.status)}</span>
                      {task.dueDate && (
                        <>
                          <span className="hidden sm:inline text-muted-foreground/30">•</span>
                          <span className={`flex items-center gap-1 ${isOverdue ? 'text-destructive font-medium' : ''}`}>
                            <Clock className="h-3 w-3" />
                            {isOverdue ? "Overdue" : formatDistanceToNow(new Date(task.dueDate), { addSuffix: true })}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0 mt-2 sm:mt-0 pl-8 sm:pl-0">
                  <Badge variant="outline" className={`text-[10px] px-1.5 uppercase font-semibold ${getPriorityColor(task.priority)}`}>
                    {task.priority}
                  </Badge>
                  
                  <div className="flex items-center gap-3 w-[120px] justify-end">
                    {task.commentCount > 0 && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50" />
                        {task.commentCount}
                      </span>
                    )}
                    <Avatar className="h-8 w-8 border">
                      <AvatarImage src={task.assignee?.profileImageUrl || undefined} />
                      <AvatarFallback className="bg-muted text-xs">
                        {task.assignee?.firstName?.charAt(0) || "?"}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center border rounded-xl bg-card border-dashed">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <ListTodo className="h-8 w-8 text-primary" />
          </div>
          <h3 className="text-xl font-semibold mb-2">No tasks found</h3>
          <p className="text-muted-foreground max-w-sm mb-6">
            Try adjusting your filters or create a new task to get started.
          </p>
          {isAdmin && (
            <Button onClick={() => setCreateTaskOpen(true)} className="rounded-full shadow-md">
              <Plus className="mr-2 h-4 w-4" /> Create Task
            </Button>
          )}
        </div>
      )}

      <CreateTaskDialog 
        open={createTaskOpen} 
        onOpenChange={setCreateTaskOpen} 
      />

      <TaskDetailDialog 
        taskId={selectedTaskId}
        open={!!selectedTaskId}
        onOpenChange={(open) => !open && setSelectedTaskId(null)}
        currentUser={profile || null}
      />
    </div>
  );
}
