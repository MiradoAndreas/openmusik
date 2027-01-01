import { ClerkProvider } from "@clerk/nextjs";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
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
        <ClerkProvider>
          <Navigation />
          <Playback>
            <main>
              <TeamPicker />
              {children}
            </main>
          </Playback>
        </ClerkProvider>
      </body>
    </html>
  );
}
