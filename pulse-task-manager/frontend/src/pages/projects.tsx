import { useState } from "react";
import { Link } from "wouter";
import { useListProjects, useGetMyProfile } from "@workspace/api-client-react";
import { motion } from "framer-motion";
import { Plus, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { SectionLoader } from "@/components/ui/loader";
import { CreateProjectDialog } from "@/components/CreateProjectDialog";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0 }
};

export default function Projects() {
  const { data: projects, isLoading } = useListProjects();
  const { data: profile } = useGetMyProfile();
  const [createOpen, setCreateOpen] = useState(false);

  const isAdmin = profile?.role === "admin";

  if (isLoading) {
    return <SectionLoader />;
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Projects</h1>
          <p className="text-muted-foreground">Manage your team's initiatives and track progress.</p>
        </div>
        {isAdmin && (
          <Button onClick={() => setCreateOpen(true)} className="shrink-0 rounded-full h-11 px-6 shadow-md hover:shadow-lg transition-all">
            <Plus className="mr-2 h-4 w-4" /> New Project
          </Button>
        )}
      </div>

      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen} />

      {projects && projects.length > 0 ? (
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {projects.map((project) => {
            const progress = project.taskCount > 0 ? (project.doneCount / project.taskCount) * 100 : 0;
            
            return (
              <motion.div key={project.id} variants={itemVariants}>
                <Link href={`/projects/${project.id}`}>
                  <Card className="h-full hover-elevate cursor-pointer border overflow-hidden flex flex-col group transition-all duration-200 hover:border-primary/20">
                    <div className="h-2 w-full" style={{ backgroundColor: project.color }} />
                    <CardHeader className="pb-3 flex-none">
                      <CardTitle className="text-xl group-hover:text-primary transition-colors">{project.name}</CardTitle>
                      {project.description && (
                        <CardDescription className="line-clamp-2 mt-2">{project.description}</CardDescription>
                      )}
                    </CardHeader>
                    <CardContent className="mt-auto pt-4 border-t border-border/50">
                      <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                          <div className="flex -space-x-2 overflow-hidden">
                            {project.members.slice(0, 4).map((member) => (
                              <Avatar key={member.id} className="h-8 w-8 inline-block border-2 border-background">
                                <AvatarImage src={member.profileImageUrl || undefined} />
                                <AvatarFallback className="text-[10px]">{member.firstName?.charAt(0) || "U"}</AvatarFallback>
                              </Avatar>
                            ))}
                            {project.members.length > 4 && (
                              <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium border-2 border-background z-10">
                                +{project.members.length - 4}
                              </div>
                            )}
                            {project.members.length === 0 && (
                              <span className="text-xs text-muted-foreground ml-2">No members</span>
                            )}
                          </div>
                          <span className="text-sm font-medium text-muted-foreground">
                            {project.doneCount} / {project.taskCount} tasks
                          </span>
                        </div>
                        <Progress value={progress} className="h-1.5 bg-secondary" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center border rounded-xl bg-card border-dashed">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <FolderKanban className="h-8 w-8 text-primary" />
          </div>
          <h3 className="text-xl font-semibold mb-2">No projects yet</h3>
          <p className="text-muted-foreground max-w-sm mb-6">
            Get started by creating a new project to organize your team's tasks.
          </p>
          {isAdmin && (
            <Button onClick={() => setCreateOpen(true)} className="rounded-full shadow-md">
              <Plus className="mr-2 h-4 w-4" /> Create Project
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
