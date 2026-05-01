import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { 
  useGetTask, 
  useUpdateTask, 
  useDeleteTask,
  useListTaskComments,
  useAddTaskComment,
  useListUsers,
  getGetTaskQueryKey,
  getListTasksQueryKey,
  getListTaskCommentsQueryKey,
  getGetProjectQueryKey,
  getGetDashboardStatsQueryKey,
  getGetTeamWorkloadQueryKey,
  getGetUpcomingDeadlinesQueryKey
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Trash2, Send, Clock, AlertCircle } from "lucide-react";
import { Member, TaskStatus, TaskPriority } from "@workspace/api-client-react";

interface TaskDetailDialogProps {
  taskId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUser: Member | null;
}

export function TaskDetailDialog({ taskId, open, onOpenChange, currentUser }: TaskDetailDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState("");

  const { data: task, isLoading: taskLoading } = useGetTask(taskId || "", { 
    query: { enabled: !!taskId && open, queryKey: getGetTaskQueryKey(taskId || "") } 
  });
  
  const { data: comments, isLoading: commentsLoading } = useListTaskComments(taskId || "", {
    query: { enabled: !!taskId && open, queryKey: getListTaskCommentsQueryKey(taskId || "") }
  });

  const { data: users } = useListUsers();

  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const addComment = useAddTaskComment();

  const isAdmin = currentUser?.role === "admin";
  const isAssignee = currentUser?.id === task?.assigneeId;
  const canEdit = isAdmin || isAssignee;

  const handleStatusChange = (status: TaskStatus) => {
    if (!taskId || !canEdit) return;
    updateTask.mutate({ taskId, data: { status } }, {
      onSuccess: () => invalidateAll(task?.projectId)
    });
  };

  const handlePriorityChange = (priority: TaskPriority) => {
    if (!taskId || !isAdmin) return;
    updateTask.mutate({ taskId, data: { priority } }, {
      onSuccess: () => invalidateAll(task?.projectId)
    });
  };

  const handleAssigneeChange = (assigneeId: string) => {
    if (!taskId || !isAdmin) return;
    updateTask.mutate({ taskId, data: { assigneeId: assigneeId === "unassigned" ? null : assigneeId } }, {
      onSuccess: () => invalidateAll(task?.projectId)
    });
  };

  const handleDelete = () => {
    if (!taskId || !isAdmin) return;
    if (confirm("Are you sure you want to delete this task?")) {
      deleteTask.mutate({ taskId }, {
        onSuccess: () => {
          invalidateAll(task?.projectId);
          toast({ title: "Task deleted" });
          onOpenChange(false);
        }
      });
    }
  };

  const handleAddComment = () => {
    if (!taskId || !commentText.trim()) return;
    addComment.mutate({ taskId, data: { body: commentText } }, {
      onSuccess: () => {
        setCommentText("");
        queryClient.invalidateQueries({ queryKey: getListTaskCommentsQueryKey(taskId) });
      }
    });
  };

  const invalidateAll = (projectId?: string) => {
    queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() });
    if (projectId) queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetTeamWorkloadQueryKey() });
    if (taskId) queryClient.invalidateQueries({ queryKey: getGetTaskQueryKey(taskId) });
  };

  if (!taskId || !open) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] h-[90vh] sm:h-[80vh] flex flex-col p-0 overflow-hidden">
        {taskLoading || !task ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <DialogHeader className="px-6 pt-6 pb-4 border-b">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="outline" className="font-normal" style={{ borderColor: task.projectColor, color: task.projectColor }}>
                      {task.projectName}
                    </Badge>
                  </div>
                  <DialogTitle className="text-xl">{task.title}</DialogTitle>
                </div>
                {isAdmin && (
                  <Button variant="ghost" size="icon" className="text-destructive shrink-0" onClick={handleDelete}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
              <ScrollArea className="flex-1 p-6">
                <div className="space-y-6">
                  {/* Properties */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Status</label>
                      <Select 
                        value={task.status} 
                        onValueChange={handleStatusChange}
                        disabled={!canEdit || updateTask.isPending}
                      >
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todo">To Do</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="done">Done</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Priority</label>
                      <Select 
                        value={task.priority} 
                        onValueChange={handlePriorityChange}
                        disabled={!isAdmin || updateTask.isPending}
                      >
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Assignee</label>
                      <Select 
                        value={task.assigneeId || "unassigned"} 
                        onValueChange={handleAssigneeChange}
                        disabled={!isAdmin || updateTask.isPending}
                      >
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">Unassigned</SelectItem>
                          {users?.map(u => (
                            <SelectItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Due Date</label>
                      <div className="h-8 px-3 py-1 text-sm border rounded-md bg-muted/50 flex items-center text-muted-foreground">
                        {task.dueDate ? format(new Date(task.dueDate), "MMM d, yyyy") : "No due date"}
                      </div>
                    </div>
                  </div>

                  <Separator />

                  {/* Description */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Description</label>
                    <div className="text-sm whitespace-pre-wrap text-muted-foreground">
                      {task.description || "No description provided."}
                    </div>
                  </div>

                  <Separator />

                  {/* Comments */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-medium">Activity</h4>
                    
                    <div className="space-y-4">
                      {comments?.map(comment => (
                        <div key={comment.id} className="flex gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={comment.author?.profileImageUrl || undefined} />
                            <AvatarFallback>{comment.author?.firstName?.charAt(0) || "U"}</AvatarFallback>
                          </Avatar>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-baseline justify-between">
                              <span className="text-sm font-medium">{comment.author?.firstName} {comment.author?.lastName}</span>
                              <span className="text-xs text-muted-foreground">{format(new Date(comment.createdAt), "MMM d, h:mm a")}</span>
                            </div>
                            <p className="text-sm text-foreground/90 whitespace-pre-wrap">{comment.body}</p>
                          </div>
                        </div>
                      ))}
                      {comments?.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-2">No comments yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              </ScrollArea>
              
              <div className="p-4 border-t bg-muted/20 md:hidden">
                 <div className="flex gap-2">
                  <Input 
                    placeholder="Add a comment..." 
                    value={commentText} 
                    onChange={e => setCommentText(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddComment()}
                  />
                  <Button size="icon" onClick={handleAddComment} disabled={!commentText.trim() || addComment.isPending}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
            
            <div className="hidden md:block p-4 border-t bg-muted/20">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add a comment..." 
                  value={commentText} 
                  onChange={e => setCommentText(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddComment()}
                />
                <Button size="icon" onClick={handleAddComment} disabled={!commentText.trim() || addComment.isPending}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
