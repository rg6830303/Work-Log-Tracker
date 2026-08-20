import type { Metadata } from "next";
import { CustomerForm } from "@/components/CustomerForm";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Add customer" };
export const dynamic = "force-dynamic";

export default function NewCustomerPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Add customer"
        subtitle="Optional — logging a job for a new name creates the customer for you."
      />
      <CustomerForm />
    </div>
  );
}
