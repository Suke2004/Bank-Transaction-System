"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Skeleton } from "../ui/Skeleton";
import { TrendItem } from "../../lib/api/analytics";

const ChartComponent = dynamic(
  () => import("./TrendChartInner").then((mod) => mod.TrendChartInner),
  {
    ssr: false,
    loading: () => <Skeleton height={280} borderRadius="12px" />,
  }
);

interface TrendChartProps {
  trendData: TrendItem[];
}

export const TrendChart: React.FC<TrendChartProps> = (props) => {
  return <ChartComponent {...props} />;
};
