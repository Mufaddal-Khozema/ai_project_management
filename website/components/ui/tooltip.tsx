"use client";

import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";

export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({
  children,
  className = "",
  ...props
}: ComponentPropsWithoutRef<typeof TooltipPrimitive.Popup> & {
  children: ReactNode;
}) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner sideOffset={6}>
        <TooltipPrimitive.Popup
          className={`z-50 max-w-xs rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-ink shadow-soft ${className}`}
          {...props}
        >
          {children}
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}
