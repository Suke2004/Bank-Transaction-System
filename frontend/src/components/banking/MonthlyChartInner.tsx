"use client";

import React from "react";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
} from "chart.js";

// Register Chart.js components
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface MonthlyChartInnerProps {
  chartData: {
    labels: string[];
    credits: number[];
    debits: number[];
  };
}

export const MonthlyChartInner: React.FC<MonthlyChartInnerProps> = ({ chartData }) => {
  const data = {
    labels: chartData.labels,
    datasets: [
      {
        label: "Incoming (Credits)",
        data: chartData.credits,
        backgroundColor: "rgba(11, 79, 58, 0.78)",
        borderColor: "#0B4F3A",
        borderWidth: 1,
        borderRadius: 6,
      },
      {
        label: "Outgoing (Debits)",
        data: chartData.debits,
        backgroundColor: "rgba(190, 18, 60, 0.75)",
        borderColor: "#BE123C",
        borderWidth: 1,
        borderRadius: 6,
      },
    ],
  };

  const options: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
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

  return (
    <div style={{ height: "300px", width: "100%", position: "relative" }}>
      <Bar data={data} options={options} />
    </div>
  );
};
