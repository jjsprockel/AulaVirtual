"use client";

import * as React from "react";

import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="top-center"
      toastOptions={{
        classNames: {
          toast: "bg-card text-foreground border-border shadow-md",
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
