import type {
  CandidateParserResult,
  DocumentCandidate,
  DocumentKind,
} from "../types";
import { parseInterest } from "./interest";
import { parsePayslip } from "./payslip";
import { parseW2 } from "./w2";

export function parseDocumentCandidate(
  kind: DocumentKind,
  text: string,
): CandidateParserResult<DocumentCandidate> | null {
  switch (kind) {
    case "w2":
      return parseW2(text);
    case "1099-int":
    case "interest-statement":
      return parseInterest(text, kind);
    case "payslip":
      return parsePayslip(text);
    case "unknown":
      return null;
  }
}

export { parseInterest } from "./interest";
export { parsePayslip } from "./payslip";
export { parseW2 } from "./w2";
