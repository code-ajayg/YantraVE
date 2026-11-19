"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "destructive" | "info";
}

export function Alert({
  variant = "default",
  className,
  ...props
}: AlertProps) {
  const variants = {
    default: "border border-border bg-surface text-text",
    destructive:
      "border border-red-200 bg-red-50 text-red-900",
    info: "border border-info-soft bg-info-soft text-info",
  };
  return (
    <div
      role="alert"
      className={cn(
        "rounded-lg border p-4",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

interface AlertTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}

export function AlertTitle({ className, ...props }: AlertTitleProps) {
  return (
    <h3
      className={cn(
        "font-semibold text-text",
        className,
      )}
      {...props}
    />
  );
}

interface AlertDescriptionProps
  extends React.HTMLAttributes<HTMLParagraphElement> {}

export function AlertDescription({
  className,
  ...props
}: AlertDescriptionProps) {
  return (
    <p
      className={cn("text-sm text-text-muted", className)}
      {...props}
    />
  );
}
