import type {
  DocumentClassification,
  DocumentKind,
} from "./types";

interface Score {
  kind: Exclude<DocumentKind, "unknown">;
  points: number;
  signals: string[];
}

function addSignal(
  score: Score,
  matches: boolean,
  points: number,
  signal: string,
): void {
  if (matches) {
    score.points += points;
    score.signals.push(signal);
  }
}

export function classifyDocument(
  text: string,
  fileName = "",
): DocumentClassification {
  const searchable = `${fileName}\n${text}`.toLowerCase();
  const scores: Score[] = [
    { kind: "w2", points: 0, signals: [] },
    { kind: "1099-int", points: 0, signals: [] },
    { kind: "interest-statement", points: 0, signals: [] },
    { kind: "payslip", points: 0, signals: [] },
  ];
  const [w2, form1099, interest, payslip] = scores;

  addSignal(w2, /\bform\s+w-?2\b/.test(searchable), 8, "form_w2");
  addSignal(
    w2,
    /\bwage\s+and\s+tax\s+statement\b/.test(searchable),
    6,
    "wage_tax_statement",
  );
  addSignal(
    w2,
    /wages?,?\s+tips?,?\s+(?:and\s+)?other\s+compensation/.test(searchable),
    3,
    "w2_box_1_label",
  );
  addSignal(
    w2,
    /employer(?:'s)?\s+(?:name|identification)/.test(searchable),
    2,
    "employer_label",
  );
  addSignal(w2, /(?:^|[^a-z])w-?2(?:[^a-z]|$)/.test(fileName.toLowerCase()), 3, "w2_filename");

  addSignal(
    form1099,
    /\b(?:form\s+)?1099-?int\b/.test(searchable),
    8,
    "form_1099_int",
  );
  addSignal(
    form1099,
    /\binterest\s+income\b/.test(searchable),
    4,
    "interest_income_label",
  );
  addSignal(
    form1099,
    /payer(?:'s)?\s+(?:name|tin)/.test(searchable),
    2,
    "payer_label",
  );
  addSignal(
    form1099,
    /1099-?int/.test(fileName.toLowerCase()),
    3,
    "1099_int_filename",
  );

  addSignal(
    interest,
    /\b(?:annual\s+)?interest\s+statement\b/.test(searchable),
    6,
    "interest_statement",
  );
  addSignal(
    interest,
    /\btaxable\s+interest\b/.test(searchable),
    3,
    "taxable_interest",
  );
  addSignal(
    interest,
    /\binterest\s+(?:earned|paid)\b/.test(searchable),
    2,
    "interest_earned",
  );
  addSignal(
    interest,
    /interest/.test(fileName.toLowerCase()),
    3,
    "interest_filename",
  );

  addSignal(
    payslip,
    /\b(?:pay\s*stub|payslip|earnings\s+statement)\b/.test(searchable),
    7,
    "payslip_label",
  );
  addSignal(
    payslip,
    /\bpay\s+period\b/.test(searchable),
    3,
    "pay_period",
  );
  addSignal(payslip, /\bgross\s+pay\b/.test(searchable), 2, "gross_pay");
  addSignal(payslip, /\bnet\s+pay\b/.test(searchable), 2, "net_pay");
  addSignal(payslip, /\bytd\b|year\s+to\s+date/.test(searchable), 2, "ytd");
  addSignal(
    payslip,
    /pay(?:stub|slip)|payslip/.test(fileName.toLowerCase()),
    3,
    "payslip_filename",
  );

  scores.sort((left, right) => right.points - left.points);
  const winner = scores[0];
  if (winner.points < 3) {
    return { kind: "unknown", confidence: 0.2, signals: [] };
  }

  return {
    kind: winner.kind,
    confidence: Math.min(0.99, 0.45 + winner.points * 0.04),
    signals: winner.signals,
  };
}
