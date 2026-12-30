import type { Metadata } from "next";
import { PortfolioWorkbench } from "@/components/PortfolioWorkbench";

export const metadata: Metadata = {
  title: "Workbench | PortfolioLab",
  description:
    "Interactive portfolio builder, historical backtester, MPT optimizer, and Monte Carlo simulator.",
};

export default function AppPage() {
  return <PortfolioWorkbench />;
}
