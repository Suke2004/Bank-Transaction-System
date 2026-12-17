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
        borderColor: "#0B4F3A",
        backgroundColor: "rgba(11, 79, 58, 0.1)",
        fill: true,
        tension: 0.35,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
      {
        label: "Outgoing (Debits)",
        data: debits,
        borderColor: "#BE123C",
        backgroundColor: "rgba(190, 18, 60, 0.08)",
        fill: true,
        tension: 0.35,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
      {
        label: "Net Cash Flow",
        data: net,
        borderColor: "#0F2942",
        backgroundColor: "rgba(15, 41, 66, 0.06)",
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
          color: "#475569",
          font: {
            family: "var(--font-sans), system-ui",
            weight: 600,
          },
        },
      },
      tooltip: {
        backgroundColor: "#0F172A",
        titleColor: "#F8FAFC",
        bodyColor: "#F8FAFC",
        borderColor: "#334155",
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        grid: {
          color: "#E2E8F0",
        },
        ticks: {
          color: "#475569",
          font: {
            family: "var(--font-sans)",
          },
        },
      },
      y: {
        grid: {
          color: "#E2E8F0",
        },
        ticks: {
          color: "#475569",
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
