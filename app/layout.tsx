import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Playback } from "@/components/library-tools";
import { Navigation, TeamPicker } from "@/components/shell";
export const metadata = {
  title: "OpenMusik",
  description: "Create, arrange and organize songs.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <ClerkProvider
          appearance={{
            theme: shadcn,
            variables: {
              fontFamily: "var(--font-sans)",
              borderRadius: "var(--radius)",
            },
          }}
        >
          <div className="app-shell">
            <Playback>
              <ScrollArea className="navigation-scroll">
                <Navigation />
              </ScrollArea>
              <main>
                <ScrollArea className="h-full">
                  <TeamPicker />
                  {children}
                </ScrollArea>
              </main>
            </Playback>
          </div>
        </ClerkProvider>
      </body>
    </html>
  );
}
