import Footer from "@/components/footer";
import Header from "@/components/header/header";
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
      <main className="site-main container">{children}</main>
      <Footer />
    </>
  );
}
