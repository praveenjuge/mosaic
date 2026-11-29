import { useClerkAppearance } from "@/components/auth/use-clerk-appearance";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { loadClerkUI } from "@/lib/clerk-ui";
import { useClerk, useUser } from "@clerk/tanstack-react-start";
import { useId } from "react";
import { LogOut, Settings } from "vadivam-react";

/**
 * Clerk's avatar images take resize parameters. One 64px copy, sharp at 2x,
 * serves both the button and the menu, so the browser fetches it once.
 */
function avatarUrl(imageUrl: string) {
  const url = new URL(imageUrl);
  url.searchParams.set("width", "64");
  url.searchParams.set("height", "64");
  url.searchParams.set("fit", "crop");
  return url.toString();
}

/**
 * The header's account menu, in place of Clerk's `<UserButton>`: rendering
 * that downloads Clerk's whole UI bundle with every signed-in page. "Manage
 * account" opens Clerk's profile modal, loading its UI then (or earlier,
 * once the menu opens).
 */
export default function UserProfile() {
  const { isLoaded, user } = useUser();
  const clerk = useClerk();
  const appearance = useClerkAppearance();
  const nameId = useId();

  if (!isLoaded) return <Skeleton className="size-8 rounded-full!" />;
  if (!user) return null;

  const email = user.primaryEmailAddress?.emailAddress;
  const name = user.fullName || user.username || email || "Your account";

  return (
    <div className="flex items-center">
      <DropdownMenu
        onOpenChange={(open) => {
          if (!open) return;
          loadClerkUI().catch(() => {
            // "Manage account" tries again.
          });
        }}
      >
        <DropdownMenuTrigger
          aria-label="Open account menu"
          className="focus-visible:ring-ring/50 block size-7 shrink-0 overflow-hidden rounded-full outline-none focus-visible:ring-3"
        >
          <img
            src={avatarUrl(user.imageUrl)}
            alt=""
            width={28}
            height={28}
            className="size-full object-cover"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          aria-labelledby={nameId}
          className="w-64 max-w-[calc(100vw-2rem)]"
        >
          <div className="flex items-center gap-2.5 px-1.5 py-2">
            <img
              src={avatarUrl(user.imageUrl)}
              alt=""
              width={32}
              height={32}
              className="size-8 shrink-0 rounded-full object-cover"
            />
            <div className="min-w-0 text-sm">
              <p id={nameId} className="truncate font-medium">
                {name}
              </p>
              {email && email !== name ? (
                <p className="text-muted-foreground truncate text-xs">
                  {email}
                </p>
              ) : null}
            </div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              clerk.openUserProfile({ appearance });
            }}
          >
            <Settings />
            Manage account
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              void clerk.signOut({ redirectUrl: "/" });
            }}
          >
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
