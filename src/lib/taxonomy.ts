export const TAXONOMY_PRESETS: Record<string, Record<string, string[]>> = {
  'Cloud & Platform': {
    'Identity & Access': ['OAuth & SSO', 'Security Rules & IAM', 'Key Rotation', 'Audit Controls'],
    'Infrastructure & SRE': ['Kubernetes Ops', 'Observability & Tracing', 'Incident Response', 'CI/CD Pipelines'],
    'API Gateway': ['Rate Limiting', 'Schema Validation', 'Edge Routing', 'Caching Layer'],
  },
  'Core Payments': {
    'Payment Processing': ['Settlement Engine', 'Wire & ACH', 'Fraud Screening', 'Reconciliation'],
    'Account Services': ['Onboarding & KYC', 'Ledger Sync', 'Statement Generation'],
  },
  'Customer Experience': {
    'Web & Mobile Apps': ['Design System', 'Responsive UI', 'Checkout Flows', 'Core Web Vitals'],
    'CRM & Notifications': ['Event Tracking', 'Customer Portal', 'Email & Push Delivery'],
  },
  'Data & AI Ops': {
    'Data Engineering': ['ETL Pipelines', 'Warehouse Modeling', 'Data Quality Checks'],
    'Applied AI': ['Model Serving', 'Prompt Evaluation', 'RAG Indexing'],
  },
  'Risk & Finance': {
    'Compliance & Audit': ['Access Reviews', 'Data Retention', 'Regulatory Reporting'],
    'Billing & Revenue': ['Invoicing', 'Usage Metering', 'Tax Calculation'],
  },
};

export function getLobOptions(extraLobs: string[] = []): string[] {
  const set = new Set<string>(Object.keys(TAXONOMY_PRESETS));
  extraLobs.forEach((v) => {
    const clean = v.trim();
    if (clean) set.add(clean);
  });
  return Array.from(set);
}

export function getProcessOptions(lob: string, extraProcesses: string[] = []): string[] {
  const set = new Set<string>();
  const presetProcesses = TAXONOMY_PRESETS[lob];
  if (presetProcesses) {
    Object.keys(presetProcesses).forEach((p) => set.add(p));
  } else if (!lob) {
    Object.values(TAXONOMY_PRESETS).forEach((procMap) => {
      Object.keys(procMap).forEach((p) => set.add(p));
    });
  }
  extraProcesses.forEach((v) => {
    const clean = v.trim();
    if (clean) set.add(clean);
  });
  return Array.from(set);
}

export function getSubProcessOptions(
  lob: string,
  process: string,
  extraSubProcesses: string[] = []
): string[] {
  const set = new Set<string>();
  if (lob && process && TAXONOMY_PRESETS[lob]?.[process]) {
    TAXONOMY_PRESETS[lob][process].forEach((sp) => set.add(sp));
  } else if (process) {
    Object.values(TAXONOMY_PRESETS).forEach((procMap) => {
      procMap[process]?.forEach((sp) => set.add(sp));
    });
  } else if (lob && TAXONOMY_PRESETS[lob]) {
    Object.values(TAXONOMY_PRESETS[lob]).forEach((subs) => {
      subs.forEach((sp) => set.add(sp));
    });
  }
  extraSubProcesses.forEach((v) => {
    const clean = v.trim();
    if (clean) set.add(clean);
  });
  return Array.from(set);
}
