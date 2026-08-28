"use client";

import { CustomerForm } from "@/components/CustomerForm";
import { PageHeader } from "@/components/ui";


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
