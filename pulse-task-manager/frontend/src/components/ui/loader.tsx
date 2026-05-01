import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";

export function FullPageLoader() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col items-center gap-4"
      >
        <div className="h-16 w-16 bg-primary/10 rounded-2xl flex items-center justify-center">
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
        </div>
        <p className="text-muted-foreground font-medium animate-pulse">Loading Pulse...</p>
      </motion.div>
    </div>
  );
}

export function SectionLoader() {
  return (
    <div className="w-full py-12 flex items-center justify-center">
      <Loader2 className="h-6 w-6 text-muted-foreground animate-spin" />
    </div>
  );
}
