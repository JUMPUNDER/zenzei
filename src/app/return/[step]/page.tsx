import { notFound } from "next/navigation";

import { BasicsStep } from "../../../components/return/basics-step";
import { DocumentsStep } from "../../../components/return/documents-step";
import { IncomeStep } from "../../../components/return/income-step";
import { ReviewStep } from "../../../components/return/review-step";
import { SummaryStep } from "../../../components/return/summary-step";
import { isReturnStep } from "../../../lib/return-steps";

export function generateStaticParams() {
  return ["documents", "basics", "income", "review", "summary"].map(
    (step) => ({ step }),
  );
}

export default async function ReturnStepPage({
  params,
}: {
  params: Promise<{ step: string }>;
}) {
  const { step } = await params;
  if (!isReturnStep(step)) {
    notFound();
  }

  switch (step) {
    case "documents":
      return <DocumentsStep />;
    case "basics":
      return <BasicsStep />;
    case "income":
      return <IncomeStep />;
    case "review":
      return <ReviewStep />;
    case "summary":
      return <SummaryStep />;
  }
}
