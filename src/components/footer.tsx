import { landingSections } from "@/components/home/sections";
import { support_email, website_name } from "@/lib/constants";
import { contentLinks } from "@/lib/content";
import { useTheme, type Theme } from "@/lib/theme";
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
    <div role="group" aria-label="Theme" className="theme-toggle">
      {themes.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          aria-pressed={theme === value}
          onClick={() => setTheme(value)}
        >
          <Icon aria-hidden="true" />
        </button>
      ))}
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
      <h3>{title}</h3>
      <ul role="list">{children}</ul>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="columns">
          <div>
            <Logo />
            <p className="relaxed">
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
        <div className="bottom">
          <p className="muted small">
            &copy; {new Date().getFullYear()} {website_name}. All rights
            reserved.
          </p>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
