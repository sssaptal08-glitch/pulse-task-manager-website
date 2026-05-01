import { useGetTeamWorkload } from "@workspace/api-client-react";
import { motion } from "framer-motion";
import { Users, CheckCircle2, Clock, Circle, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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
  show: { opacity: 1, y: 0 }
};

export default function Team() {
  const { data: workload, isLoading } = useGetTeamWorkload();

  if (isLoading) {
    return <SectionLoader />;
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Team Directory</h1>
        <p className="text-muted-foreground">View team members and their current workload.</p>
      </div>

      {workload && workload.length > 0 ? (
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
        >
          {workload.map((entry) => (
            <motion.div key={entry.member.id} variants={itemVariants}>
              <Card className="h-full hover-elevate border flex flex-col">
                <CardHeader className="pb-4 flex flex-col items-center text-center">
                  <Avatar className="h-20 w-20 border-4 border-background shadow-sm mb-2">
                    <AvatarImage src={entry.member.profileImageUrl || undefined} />
                    <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                      {entry.member.firstName?.charAt(0) || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <CardTitle className="text-lg">
                    {entry.member.firstName} {entry.member.lastName}
                  </CardTitle>
                  <Badge variant={entry.member.role === "admin" ? "default" : "secondary"} className="mt-1.5 uppercase text-[10px] font-bold tracking-wider">
                    {entry.member.role}
                  </Badge>
                </CardHeader>
                <CardContent className="mt-auto pt-4 border-t bg-muted/20">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-sm font-medium">
                      <span className="text-muted-foreground">Total Tasks</span>
                      <span>{entry.total}</span>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-2">
                      <div className="flex flex-col items-center justify-center p-2 rounded-lg bg-background border">
                        <Circle className="h-4 w-4 text-primary mb-1" />
                        <span className="text-lg font-bold">{entry.todo}</span>
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Todo</span>
                      </div>
                      <div className="flex flex-col items-center justify-center p-2 rounded-lg bg-background border">
                        <Clock className="h-4 w-4 text-amber-500 mb-1" />
                        <span className="text-lg font-bold">{entry.inProgress}</span>
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Doing</span>
                      </div>
                      <div className="flex flex-col items-center justify-center p-2 rounded-lg bg-background border">
                        <CheckCircle2 className="h-4 w-4 text-green-500 mb-1" />
                        <span className="text-lg font-bold">{entry.done}</span>
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Done</span>
                      </div>
                    </div>
                    
                    {entry.overdue > 0 && (
                      <div className="flex items-center justify-center gap-1.5 py-1.5 rounded-md bg-destructive/10 text-destructive text-xs font-semibold">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {entry.overdue} Overdue {entry.overdue === 1 ? 'Task' : 'Tasks'}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center border rounded-xl bg-card border-dashed">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Users className="h-8 w-8 text-primary" />
          </div>
          <h3 className="text-xl font-semibold mb-2">No team members</h3>
          <p className="text-muted-foreground max-w-sm">
            It looks like there are no team members in this workspace yet.
          </p>
        </div>
      )}
    </div>
  );
}
