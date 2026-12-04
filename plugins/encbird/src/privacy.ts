import { SafeError, type Secrets } from './errors.js';
import { containsIdentifyingText } from './privacy-identifiers.js';

// Mirrors the external-learning service's detectable sensitive-text boundary. Host-collected brief pack
// situations use the same boundary before they leave the client.
const unsafe = /[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}|https?:\/\/|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\bsk-[a-z0-9_-]{12,}|-----BEGIN|\b(?:bearer|password|passwd|api[_ -]?key|secret[_ -]?key|access[_ -]?token)\s*[:= ]\s*\S+|\b\d{6}-[1-4]\d{6}\b|\b(?:ssn|social security|passport number|credit card|medical diagnosis)\b|주민등록|여권번호|신용카드번호|비밀번호/i;
const externalTools: Record<string, string> = {
  encbird_submit_memory_candidates: 'Learning evidence contains private identifiers, sensitive content, or disallowed control characters. Remove that content and retain only relevant consented evidence before submitting; never disguise it to bypass this filter. This call sent no request.',
  encbird_request_brief_pack: 'The brief pack situation contains private identifiers, sensitive content, or disallowed control characters. Generalize or remove that content and send only the situation the learner confirmed; never disguise it to bypass this filter. This call sent no request.',
};
export function filterExternalInput(name: string, input: unknown, secrets: Secrets) {
  const visit = (value: unknown): void => {
    if (typeof value === 'string') {
      if (secrets.contains(value) || /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/.test(value)) {
        throw new SafeError('PRIVACY_FILTERED', 'Input contains known authentication secrets or a token-shaped value. Remove credential content before submitting; never copy tokens into tool input or disguise them to bypass this filter. This call sent no request.');
      }
      if (Object.hasOwn(externalTools, name) && (unsafe.test(value) || containsIdentifyingText(value) || /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/.test(value))) {
        throw new SafeError('PRIVACY_FILTERED', externalTools[name]!);
      }
    } else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object') Object.values(value).forEach(visit);
  };
  visit(input);
}
