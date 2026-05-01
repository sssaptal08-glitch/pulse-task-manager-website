import { useState, useMemo } from "react";
import { useParams } from "wouter";
import { 
  useGetProject, 
  useListTasks, 
  useGetMyProfile, 
  useListUsers,
  useAddProjectMember,
  useRemoveProjectMember,
  useDeleteProject,
  useUpdateTask,
  getGetProjectQueryKey,
  getListTasksQueryKey,
  getGetDashboardStatsQueryKey,
  getGetTeamWorkloadQueryKey,
  getGetUpcomingDeadlinesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Users, Settings, Trash2, CheckCircle2, Clock, Circle, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { SectionLoader } from "@/components/ui/loader";
import { CreateTaskDialog } from "@/components/CreateTaskDialog";
import { TaskDetailDialog } from "@/components/TaskDetailDialog";
import { useToast } from "@/hooks/use-toast";
import { TaskStatus, TaskPriority } from "@workspace/api-client-react";
import { motion } from "framer-motion";
import { format } from "date-fns";

export default function ProjectDetail() {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const { data: project, isLoading: projectLoading } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) }
  });
  
  const { data: tasks, isLoading: tasksLoading } = useListTasks({ projectId }, {
    query: { enabled: !!projectId, queryKey: getListTasksQueryKey({ projectId }) }
  });

  const { data: profile } = useGetMyProfile();
  const { data: users } = useListUsers();

  const addMember = useAddProjectMember();
  const removeMember = useRemoveProjectMember();
  const deleteProject = useDeleteProject();
  const updateTask = useUpdateTask();

  const isAdmin = profile?.role === "admin";

  const handleAddMember = (userId: string) => {
    addMember.mutate({ projectId, data: { userId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
      }
    });
  };

  const handleRemoveMember = (userId: string) => {
    removeMember.mutate({ projectId, userId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
      }
    });
  };

  const handleStatusChange = (taskId: string, status: TaskStatus) => {
    const task = tasks?.find(t => t.id === taskId);
    if (!task) return;
    if (!isAdmin && task.assigneeId !== profile?.id) return;

    updateTask.mutate({ taskId, data: { status } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTasksQueryKey({ projectId }) });
        queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTeamWorkloadQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetUpcomingDeadlinesQueryKey() });
      }
    });
  };

  const columns = useMemo(() => {
    if (!tasks) return { todo: [], in_progress: [], done: [] };
    return {
      todo: tasks.filter(t => t.status === "todo"),
      in_progress: tasks.filter(t => t.status === "in_progress"),
      done: tasks.filter(t => t.status === "done"),
    };
  }, [tasks]);

  if (projectLoading || tasksLoading) {
    return <SectionLoader />;
  }

  if (!project) {
    return <div className="p-8">Project not found.</div>;
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex-none p-6 lg:p-8 border-b bg-card">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl flex items-center justify-center shadow-sm" style={{ backgroundColor: project.color }}>
                <FolderKanban className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">{project.name}</h1>
                {project.description && (
                  <p className="text-muted-foreground mt-1">{project.description}</p>
                )}
              </div>
            </div>
            
            {isAdmin && (
              <div className="flex items-center gap-2">
                <Button onClick={() => setCreateTaskOpen(true)} className="rounded-full shadow-sm">
                  <Plus className="mr-2 h-4 w-4" /> New Task
                </Button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <div className="flex -space-x-2">
                {project.members.map((member) => (
                  <Avatar key={member.id} className="h-8 w-8 border-2 border-card">
                    <AvatarImage src={member.profileImageUrl || undefined} />
                    <AvatarFallback className="text-[10px]">{member.firstName?.charAt(0) || "U"}</AvatarFallback>
                  </Avatar>
                ))}
              </div>
              
              {isAdmin && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="ml-2 h-8 rounded-full shadow-sm">
                      Manage Team
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[200px] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Search team..." />
                      <CommandList>
                        <CommandEmpty>No users found.</CommandEmpty>
                        <CommandGroup heading="Team Members">
                          {users?.map(user => {
                            const isMember = project.members.some(m => m.id === user.id);
                            return (
                              <CommandItem
                                key={user.id}
                                onSelect={() => {
                                  if (isMember) handleRemoveMember(user.id);
                                  else handleAddMember(user.id);
                                }}
                                className="flex items-center justify-between"
                              >
                                <span>{user.firstName} {user.lastName}</span>
                                {isMember && <CheckCircle2 className="h-4 w-4 text-primary" />}
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto p-6 lg:p-8">
        <div className="max-w-7xl mx-auto h-full flex gap-6 pb-4 items-start min-w-[900px]">
          {/* To Do Column */}
          <div className="flex-1 flex flex-col gap-4 bg-muted/30 rounded-xl p-4 border h-full max-h-full">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Circle className="h-4 w-4 text-muted-foreground" />
                To Do
                <Badge variant="secondary" className="ml-2 bg-background">{columns.todo.length}</Badge>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {columns.todo.map(task => (
                <TaskCard 
                  key={task.id} 
                  task={task} 
                  onClick={() => setSelectedTaskId(task.id)}
                  canEdit={isAdmin || task.assigneeId === profile?.id}
                  onStatusChange={(status: TaskStatus) => handleStatusChange(task.id, status)}
                />
              ))}
            </div>
          </div>

          {/* In Progress Column */}
          <div className="flex-1 flex flex-col gap-4 bg-muted/30 rounded-xl p-4 border h-full max-h-full">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Clock className="h-4 w-4 text-amber-500" />
                In Progress
                <Badge variant="secondary" className="ml-2 bg-background">{columns.in_progress.length}</Badge>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {columns.in_progress.map(task => (
                <TaskCard 
                  key={task.id} 
                  task={task} 
                  onClick={() => setSelectedTaskId(task.id)}
                  canEdit={isAdmin || task.assigneeId === profile?.id}
                  onStatusChange={(status: TaskStatus) => handleStatusChange(task.id, status)}
                />
              ))}
            </div>
          </div>

          {/* Done Column */}
          <div className="flex-1 flex flex-col gap-4 bg-muted/30 rounded-xl p-4 border h-full max-h-full">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                Done
                <Badge variant="secondary" className="ml-2 bg-background">{columns.done.length}</Badge>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {columns.done.map(task => (
                <TaskCard 
                  key={task.id} 
                  task={task} 
                  onClick={() => setSelectedTaskId(task.id)}
                  canEdit={isAdmin || task.assigneeId === profile?.id}
                  onStatusChange={(status: TaskStatus) => handleStatusChange(task.id, status)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <CreateTaskDialog 
        open={createTaskOpen} 
        onOpenChange={setCreateTaskOpen} 
        defaultProjectId={projectId} 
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

function TaskCard({ task, onClick, canEdit, onStatusChange }: any) {
  const getPriorityColor = (p: string) => {
    switch(p) {
      case "high": return "text-destructive border-destructive/20 bg-destructive/10";
      case "medium": return "text-amber-600 border-amber-500/20 bg-amber-500/10";
      case "low": return "text-green-600 border-green-500/20 bg-green-500/10";
      default: return "text-muted-foreground border-border bg-muted";
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer group"
      onClick={onClick}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <h4 className="font-medium text-sm leading-tight group-hover:text-primary transition-colors">{task.title}</h4>
        </div>
        
        <div className="flex items-center justify-between">
          <Badge variant="outline" className={`text-[10px] px-1.5 uppercase font-semibold ${getPriorityColor(task.priority)}`}>
            {task.priority}
          </Badge>
          
          <div className="flex items-center gap-2">
            {task.commentCount > 0 && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50" />
                {task.commentCount}
              </span>
            )}
            {task.assignee && (
              <Avatar className="h-6 w-6 border">
                <AvatarImage src={task.assignee.profileImageUrl || undefined} />
                <AvatarFallback className="text-[10px]">{task.assignee.firstName?.charAt(0)}</AvatarFallback>
              </Avatar>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
