"use client";

import React from "react";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
} from "chart.js";
import { TrendItem } from "../../lib/api/analytics";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Title,
  Tooltip,
  Legend
);

interface TrendChartInnerProps {
  trendData: TrendItem[];
}

export const TrendChartInner: React.FC<TrendChartInnerProps> = ({ trendData }) => {
  const labels = trendData.map((t) => t.label);
  const credits = trendData.map((t) => t.credit);
  const debits = trendData.map((t) => t.debit);
  const net = trendData.map((t) => t.net);

  const data = {
    labels,
    datasets: [
      {
        label: "Incoming (Credits)",
        data: credits,
        borderColor: "rgb(16, 185, 129)",
        backgroundColor: "rgba(16, 185, 129, 0.14)",
        fill: true,
        tension: 0.35,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
      {
        label: "Outgoing (Debits)",
        data: debits,
        borderColor: "rgb(244, 63, 94)",
        backgroundColor: "rgba(244, 63, 94, 0.1)",
        fill: true,
        tension: 0.35,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
      {
        label: "Net Cash Flow",
        data: net,
        borderColor: "rgb(59, 130, 246)",
        backgroundColor: "rgba(59, 130, 246, 0.08)",
        borderDash: [5, 5],
        fill: false,
        tension: 0.35,
        pointRadius: 3,
        pointHoverRadius: 5,
      },
    ],
  };

  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: "index",
      intersect: false,
    },
    plugins: {
      legend: {
        position: "top" as const,
        labels: {
          color: "#8E9CAE",
          font: {
            family: "var(--font-sans), system-ui",
            weight: 600,
          },
        },
      },
      tooltip: {
        backgroundColor: "#0F1629",
        titleColor: "#F0F4FF",
        bodyColor: "#F0F4FF",
        borderColor: "#1F314F",
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        grid: {
          color: "rgba(31, 49, 79, 0.25)",
        },
        ticks: {
          color: "#8E9CAE",
          font: {
            family: "var(--font-sans)",
          },
        },
      },
      y: {
        grid: {
          color: "rgba(31, 49, 79, 0.25)",
        },
        ticks: {
          color: "#8E9CAE",
          font: {
            family: "var(--font-mono)",
          },
          callback: (value) => `₹${Number(value).toLocaleString("en-IN")}`,
        },
      },
    },
  };

  return <Line data={data} options={options} />;
};
