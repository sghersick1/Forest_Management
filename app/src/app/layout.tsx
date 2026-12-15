import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import { VercelToolbar } from "@vercel/toolbar/next";
import "./globals.css";

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["200", "300", "400", "500"],
  variable: "--font-roboto",
});

export const metadata: Metadata = {
  title: "Forest Management",
  description: "Forest Management",
};

// Kept out of the Tailwind CSS pipeline, which drops scrollbar pseudos and the scroll-timeline rules.
// The details-panel thumb moves on the compositor in step with the scroll. Script sets --thumb-travel
// when sizes change, and moves the thumb itself where scroll timelines are unsupported.
const scrollbar = `
* {
  scrollbar-width: thin;
  scrollbar-color: var(--surface-header) transparent;
}
*::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}
*::-webkit-scrollbar-track {
  background: transparent;
}
*::-webkit-scrollbar-thumb {
  background-color: var(--surface-header);
  border: 3px solid transparent;
  border-radius: 999px;
  background-clip: padding-box;
}
*::-webkit-scrollbar-thumb:hover {
  background-color: var(--text-tertiary);
}
.feature-details-scroll {
  --feature-details-pad: 0.375rem;
  padding-left: var(--feature-details-pad);
  padding-right: var(--feature-details-pad);
  scrollbar-width: none;
}
.feature-details-scroll::-webkit-scrollbar {
  width: 0;
  height: 0;
  display: none;
}
@supports (animation-timeline: --a) {
  .feature-details-scope {
    timeline-scope: --details-scroll;
  }
  .feature-details-scroll {
    scroll-timeline: --details-scroll block;
  }
  .feature-details-thumb {
    animation-name: feature-details-thumb;
    animation-timing-function: linear;
    animation-fill-mode: both;
    animation-timeline: --details-scroll;
  }
}
@keyframes feature-details-thumb {
  from { transform: translateY(0); }
  to { transform: translateY(var(--thumb-travel, 0px)); }
}
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  const shouldInjectToolbar = process.env.NODE_ENV === "development";
  return (
    <html
      lang="en"
      className={`${roboto.variable} h-full antialiased`}
    >
      <body className="flex h-dvh flex-col overflow-y-auto">
        <style href="scrollbar">{scrollbar}</style>
        {children}
        {shouldInjectToolbar ? <VercelToolbar /> : null}
      </body>
    </html>
  );
}
