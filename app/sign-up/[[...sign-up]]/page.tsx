import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignUpPage() {
  return (
    <div className="flex min-h-full py-6 items-center justify-center">
      <Suspense>
        <SignUp />
      </Suspense>
    </div>
  );
}
