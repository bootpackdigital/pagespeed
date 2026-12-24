"use client";

import { domAnimation, LazyMotion, m } from "motion/react";
import Link from "next/link";

export const CategoryScore = ({
  pageSpeedLink,
  score,
}: {
  pageSpeedLink: string;
  score: number;
}) => {
  const getColorClasses = (score: number) => {
    if (score === 0) {
      return {
        background: "fill-red-50 dark:fill-red-950/70",
        color: "fill-red-800 dark:fill-red-300",
        ring: "stroke-red-500 dark:stroke-red-400",
      };
    }
    if (score === 100) {
      return {
        background: "fill-green-50 dark:fill-green-950/70",
        color: "fill-green-800 dark:fill-green-300",
        ring: "stroke-green-600 dark:stroke-green-500",
      };
    }
    if (score >= 90) {
      return {
        background: "fill-green-50 dark:fill-green-950/70",
        color: "fill-green-800 dark:fill-green-300",
        ring: "stroke-green-400 dark:stroke-green-400",
      };
    }
    if (score >= 50) {
      return {
        background: "fill-yellow-50 dark:fill-yellow-950/70",
        color: "fill-yellow-800 dark:fill-yellow-300",
        ring: "stroke-yellow-500 dark:stroke-yellow-400",
      };
    }
    return {
      background: "fill-red-50 dark:fill-red-950/70",
      color: "fill-red-800 dark:fill-red-300",
      ring: "stroke-red-500 dark:stroke-red-400",
    };
  };

  const { background, color, ring } = getColorClasses(score);

  return (
    <>
      <Link
        className="flex justify-center items-center"
        href={pageSpeedLink}
        target="_blank"
        aria-label={`View pagespeed results for ${pageSpeedLink}`}
      >
        <LazyMotion features={domAnimation}>
          <svg className="w-full h-full" viewBox="0 0 100 100">
            <m.circle
              cx="50%"
              cy="50%"
              r="38"
              className={background}
              initial={{
                opacity: 0,
              }}
              whileInView={{
                opacity: 1,
              }}
              transition={{
                duration: 0.5,
                delay: 0.5,
              }}
              viewport={{ once: true }}
            />
            <m.circle
              cx="50%"
              cy="50%"
              r="40"
              fill="none"
              className={ring}
              strokeWidth="5"
              pathLength="100"
              initial={{
                strokeDasharray: `0 100`,
              }}
              whileInView={{
                strokeDasharray: `${score} 100`,
              }}
              transition={{
                visualDuration: 0.75,
                bounce: 0.25,
                type: "spring",
              }}
              viewport={{ once: true }}
            />
            <m.text
              x="50%"
              y="51%"
              textAnchor="middle"
              dominantBaseline="middle"
              className={color}
              fontWeight="bold"
              initial={{
                opacity: 0,
              }}
              whileInView={{
                opacity: 1,
                scale: [1, 1.2, 1],
              }}
              transition={{
                delay: 0.25,
                duration: 0.5,
              }}
              viewport={{ once: true }}
            >
              {Math.round(score) || "N/A"}
              {score > 0 && <tspan className="text-xs">%</tspan>}
            </m.text>
          </svg>
        </LazyMotion>
      </Link>
    </>
  );
};
