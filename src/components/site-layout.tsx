import { containerClass } from "@/components/container";
import Footer from "@/components/footer";
import Header from "@/components/header/header";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function SiteLayout({
  account,
  children,
}: {
  account?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <Header account={account} />
      <main className={cn(containerClass, "flex-1 pt-12 pb-20 md:pt-16")}>
        {children}
      </main>
      <Footer />
    </>
  );
}
