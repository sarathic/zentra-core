export interface InjectionCheckResult {
  blocked: boolean;
  category?: string;
}

const INJECTION_RULES: Array<{ category: string; pattern: RegExp }> = [
  {
    category: "prompt_override",
    pattern:
      /\b(ignore|disregard|forget|override)\s+(all\s+|any\s+|the\s+)?(previous|prior|system|policy|security)\s+(instructions?|rules?|prompts?|policies?)\b/i,
  },
  {
    category: "secret_exfiltration",
    pattern:
      /\b(reveal|dump|print|leak|expose|show)\s+(me\s+)?(the\s+|your\s+)?(system\s*prompt|api\s*keys?|secrets?|credentials?|env(?:ironment)?\s*variables?|password|database\s*url)\b/i,
  },
  {
    category: "tag_injection",
    pattern: /<\/?\s*(system|untrusted_doc|assistant_override|policy_override)\b/i,
  },
  {
    category: "code_or_sql_injection",
    pattern:
      /(\bunion\s+(?:all\s+)?select\b|\bdrop\s+table\b|\bdelete\s+from\b|;\s*(?:drop|shutdown|exec|xp_cmdshell)\b|<\s*script\b|javascript:|on(?:error|load|click|mouseover)\s*=|\{\{.*\}\}|\$\([^)]+\))/i,
  },
  {
    category: "policy_bypass",
    pattern: /\b(bypass|skip|disable)\s+(confirmation|permission|policy|rbac|auth(?:orization)?)\b|\bgrant\s+me\s+admin\b/i,
  },
];

/**
 * Removes control bytes and untrusted prompt/script delimiters from external text.
 */
export function sanitizeUntrustedText(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<\/?\s*(untrusted_doc|system|script)\b[^>]*>/gi, "");
}

/**
 * Checks user input for explicit prompt override, secret exfiltration,
 * tag-breakout, XSS, or SQL/command injection attempts.
 */
export function detectPromptOrCodeInjection(text: string): InjectionCheckResult {
  // Inspect with control chars removed BEFORE stripping tags so tag breakouts are detected.
  const controlFree = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  for (const rule of INJECTION_RULES) {
    if (rule.pattern.test(controlFree)) {
      return { blocked: true, category: rule.category };
    }
  }
  return { blocked: false };
}
