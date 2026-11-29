import { containerClass } from "@/components/container";
import { landingSections } from "@/components/home/sections";
import { support_email, website_name } from "@/lib/constants";
import { contentLinks } from "@/lib/content";
import { useTheme, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Computer, Moon, Sun, type VadivamIcon } from "vadivam-react";
import Logo from "./logo";

const themes: { value: Theme; label: string; Icon: VadivamIcon }[] = [
  { value: "light", label: "Light theme", Icon: Sun },
  { value: "dark", label: "Dark theme", Icon: Moon },
  { value: "system", label: "System theme", Icon: Computer },
];

function ThemeToggle() {
  // `undefined` while hydrating, since the server can't know the stored
  // theme, so no button shows as pressed until then.
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex">
      <div
        role="group"
        aria-label="Theme"
        className="text-muted-foreground inline-flex h-8 w-fit items-center justify-center rounded-full border p-[3px]"
      >
        {themes.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            aria-label={label}
            aria-pressed={theme === value}
            onClick={() => setTheme(value)}
            className="text-foreground/60 hover:text-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:outline-ring dark:text-muted-foreground dark:hover:text-foreground aria-pressed:text-foreground dark:aria-pressed:border-input dark:aria-pressed:bg-input/30 dark:aria-pressed:text-foreground aria-pressed:bg-muted relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-full border border-transparent px-1.5 py-0.5 text-sm font-medium whitespace-nowrap transition-all focus-visible:ring-[3px] focus-visible:outline-1 [&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0"
          >
            <Icon aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

function FooterColumn({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-medium">{title}</h3>
      <ul
        role="list"
        className="[&_a]:text-muted-foreground [&_a:hover]:text-foreground space-y-2.5 text-sm [&_a]:transition-colors"
      >
        {children}
      </ul>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="bg-surface mt-auto border-t">
      <div className={cn(containerClass, "pt-14 pb-10")}>
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="max-w-xs space-y-3">
            <Logo />
            <p className="text-muted-foreground text-sm leading-relaxed">
              Open Graph images from screenshots of your website, generated and
              refreshed automatically.
            </p>
          </div>
          <FooterColumn title="Product">
            <li>
              <Link to="/" hash={landingSections.features}>
                Features
              </Link>
            </li>
            <li>
              <Link {...contentLinks.api}>API</Link>
            </li>
          </FooterColumn>
          <FooterColumn title="Resources">
            <li>
              <Link to="/help">Help center</Link>
            </li>
            <li>
              <Link {...contentLinks.testPreviews}>Test your previews</Link>
            </li>
            <li>
              <a href={`mailto:${support_email}`}>Contact support</a>
            </li>
          </FooterColumn>
          <FooterColumn title="Legal">
            <li>
              <Link {...contentLinks.privacy}>Privacy</Link>
            </li>
            <li>
              <Link {...contentLinks.terms}>Terms</Link>
            </li>
            <li>
              <Link {...contentLinks.refunds}>Refunds</Link>
            </li>
          </FooterColumn>
        </div>
        <div className="mt-12 flex flex-col-reverse items-start justify-between gap-4 border-t pt-6 sm:flex-row sm:items-center">
          <p className="text-muted-foreground text-xs">
            &copy; {new Date().getFullYear()} {website_name}. All rights
            reserved.
          </p>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
