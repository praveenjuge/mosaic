import { useTheme } from "@/lib/theme";
import { dark } from "@clerk/ui/themes";

/**
 * Clerk's components in Mosaic's colors, following the app's theme. Clerk
 * reads the CSS variables in browsers with `color-mix()` or relative colors;
 * older ones get its defaults.
 */
export function useClerkAppearance() {
  const { resolvedTheme } = useTheme();
  return {
    theme: resolvedTheme === "dark" ? dark : undefined,
    variables: {
      colorPrimary: "var(--primary)",
      colorPrimaryForeground: "var(--primary-foreground)",
      borderRadius: "var(--radius)",
      fontFamily: "inherit",
    },
  };
}
