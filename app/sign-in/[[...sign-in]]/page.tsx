import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return (
    <div className="flex min-h-full py-6 items-center justify-center">
      <Suspense>
        <SignIn />
      </Suspense>
    </div>
  );
}
