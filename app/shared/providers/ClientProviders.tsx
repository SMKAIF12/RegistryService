"use client";
import React from "react";
import { ThemeContextProvider } from "@/context/ThemeContext";
import EmotionRegistry from "@/app/shared/providers/EmotionRegistry";
import { MockUserProvider } from "@/context/MockUserContext";
import { AppToaster } from "@/app/shared/common/toast/AppToaster";

/** Same providers as the portal, without next-auth: the mock signs you in as a sample user. */
export default function ClientProviders({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <EmotionRegistry>
      <ThemeContextProvider>
        <MockUserProvider>
          {children}
          <AppToaster />
        </MockUserProvider>
      </ThemeContextProvider>
    </EmotionRegistry>
  );
}
