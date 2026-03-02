// src/components/ThemeToggle.tsx
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

interface ThemeToggleProps {
  isCollapsed: boolean;
}

export default function ThemeToggle({ isCollapsed }: ThemeToggleProps) {
  const { setTheme, resolvedTheme } = useTheme();

  const isDark = resolvedTheme === "dark";
  const cycleTheme = () => setTheme(isDark ? "light" : "dark");

  return (
    <div
      onClick={cycleTheme}
      className={`
        flex items-center justify-between px-4 py-3 rounded-xl cursor-pointer
        transition-all duration-300 group relative
        ${isCollapsed ? "flex-col gap-3 py-4" : "gap-4"}
        ${isDark ? "bg-gray-800 text-white" : "bg-gray-100 text-gray-800"}
        hover:ring-2 hover:ring-blue-500 hover:ring-opacity-30
      `}
    >
      <div
        className={`flex items-center gap-3 transition-all ${
          isCollapsed ? "flex-col" : ""
        } ${resolvedTheme === "light" ? "opacity-100 scale-110" : "opacity-50"} group-hover:opacity-100`}
      >
        <Sun size={20} />
        {!isCollapsed && <span className="text-sm font-medium">Light</span>}
      </div>

      <div
        className={`flex items-center gap-3 transition-all ${
          isCollapsed ? "flex-col" : ""
        } ${isDark ? "opacity-100 scale-110" : "opacity-50"} group-hover:opacity-100`}
      >
        <Moon size={20} />
        {!isCollapsed && <span className="text-sm font-medium">Dark</span>}
      </div>

      {isCollapsed && (
        <div
          className={`
            absolute bottom-2 w-1.5 h-1.5 rounded-full bg-blue-500
            transition-all duration-300
            ${isDark ? "translate-x-6" : "-translate-x-6"}
          `}
        />
      )}
    </div>
  );
}
