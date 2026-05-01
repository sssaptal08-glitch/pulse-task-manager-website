import { useAuth } from "@workspace/replit-auth-web";
import { Button } from "@/components/ui/button";
import { Activity } from "lucide-react";
import { motion } from "framer-motion";

export function LoginScreen({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="min-h-screen w-full flex bg-background">
      <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="max-w-md w-full space-y-8 text-center"
        >
          <div className="flex justify-center">
            <div className="h-16 w-16 bg-primary rounded-2xl flex items-center justify-center shadow-lg shadow-primary/20">
              <Activity className="h-8 w-8 text-primary-foreground" />
            </div>
          </div>
          <div>
            <h2 className="mt-6 text-4xl font-extrabold text-foreground tracking-tight">
              Pulse
            </h2>
            <p className="mt-3 text-lg text-muted-foreground">
              A focused, modern workspace for your team's tasks.
            </p>
          </div>
          <div className="pt-8">
            <Button
              onClick={onLogin}
              size="lg"
              className="w-full text-lg h-14 rounded-xl shadow-lg hover:shadow-xl transition-all"
            >
              Log in to continue
            </Button>
          </div>
        </motion.div>
      </div>
      <div className="hidden lg:flex flex-1 bg-muted items-center justify-center border-l">
        <div className="max-w-2xl px-12">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="aspect-video bg-card rounded-2xl shadow-2xl border flex flex-col overflow-hidden"
          >
            <div className="h-12 border-b flex items-center px-4 space-x-2 bg-muted/30">
              <div className="h-3 w-3 rounded-full bg-red-400" />
              <div className="h-3 w-3 rounded-full bg-amber-400" />
              <div className="h-3 w-3 rounded-full bg-green-400" />
            </div>
            <div className="flex-1 p-8 flex flex-col gap-4">
              <div className="h-8 w-1/3 bg-muted rounded-lg" />
              <div className="h-32 w-full bg-muted rounded-lg" />
              <div className="grid grid-cols-3 gap-4">
                <div className="h-24 bg-muted rounded-lg" />
                <div className="h-24 bg-muted rounded-lg" />
                <div className="h-24 bg-muted rounded-lg" />
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
