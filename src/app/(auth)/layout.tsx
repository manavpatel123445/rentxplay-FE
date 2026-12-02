import { Suspense, type ReactNode } from "react";
import { AuthPreviewProvider } from "@/components/auth/auth-preview";
import { AuthSwitch, AuthSwitchFallback } from "@/components/auth/auth-switch";
import { Pegboard, type PegItem } from "@/components/auth/pegboard";
import { getItemIfAvailable } from "@/lib/data/items";

/** Shared by log in and sign up, so the switch and the pegboard stay put while the form changes. */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  // Decoration only: if the API can't answer, the board is just empty and the form still works.
  const pegged = await Promise.all(["sony-a7-iii-kit", "ps5-2-controllers", "dji-mini-3"].map((id) => getItemIfAvailable(id)));
  const pegItems: PegItem[] = pegged.flatMap((item) =>
    item ? [{ id: item.id, title: item.title, dayPrice: item.prices.oneDay, photoUrl: item.photoUrl }] : [],
  );

  return (
    <AuthPreviewProvider>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:py-5">
        <div className="flex flex-col justify-center px-1 py-4 sm:px-6 lg:px-10">
          {/* 400px: Google's widest sign-in button, so the button, inputs and submit line up. */}
          <div className="mx-auto w-full max-w-[400px]">
            <Suspense fallback={<AuthSwitchFallback />}>
              <AuthSwitch />
            </Suspense>
            {children}
          </div>
        </div>
        <Pegboard items={pegItems} />
      </div>
    </AuthPreviewProvider>
  );
}
