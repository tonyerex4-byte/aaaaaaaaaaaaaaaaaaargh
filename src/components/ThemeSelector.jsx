import { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeSelector() {
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'normal';
    return localStorage.getItem('theme') || 'normal';
  });

  useEffect(() => {
    localStorage.setItem('theme', theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const isDark = theme === 'normal';

  return (
    <select
      value={theme}
      onChange={(e) => setTheme(e.target.value)}
      className="bg-background border border-border rounded-lg px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary transition-colors"
      aria-label="Select theme"
    >
      <option value="normal">
        <Sun className="mr-2 h-4 w-4" /> Normal color
      </option>
      <option value="white">
        <Moon className="mr-2 h-4 w-4" /> White
      </option>
    </select>
  );
}