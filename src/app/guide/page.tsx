import type { Metadata } from "next";
import { GuidePage } from "@/components/GuidePage";

export const metadata: Metadata = {
  title: "Guide & Methodology — PortfolioLab",
  description:
    "Learn how to build, backtest, optimize, and stress-test portfolios in PortfolioLab, including metric definitions, data sources, and quantitative methodology.",
};

export default function GuideRoutePage() {
  return <GuidePage />;
}
