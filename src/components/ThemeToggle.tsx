import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/useTheme";

export const ThemeToggle = ({ className = "" }: { className?: string }) => {
  const { isDark, toggleTheme } = useTheme();

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      title={isDark ? "Modo claro" : "Modo oscuro"}
      className={`h-8 w-8 sm:h-10 sm:w-10 rounded-full border border-border bg-card text-foreground transition-colors duration-300 hover:bg-secondary ${className}`}
    >
      {isDark ? <Moon className="h-4 w-4 sm:h-5 sm:w-5 text-primary" /> : <Sun className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />}
    </Button>
  );
};
