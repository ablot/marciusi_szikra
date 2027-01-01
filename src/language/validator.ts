import { reconstructText } from './builder';
import type { HuMorphemeRole, HuSentence, HuToken } from './types';

const VALID_MORPHEME_ROLES = new Set<HuMorphemeRole>([
  'coverb',
  'stem',
  'derivational',
  'plural',
  'possessive',
  'tense-mood',
  'person-agreement',
  'case',
  'linking-vowel',
  'enclitic',
]);

export interface ValidationIssue {
  sentenceId: string;
  severity: 'error' | 'warn';
  message: string;
}

export function validateSentence(sentence: HuSentence): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const tokenIds = new Set<string>();
  const tokenById = new Map<string, HuToken>();

  if (!sentence.id || !sentence.text || !sentence.naturalTranslation) {
    issues.push({
      sentenceId: sentence.id || '<missing-id>',
      severity: 'error',
      message: 'Missing required id, text, or naturalTranslation',
    });
  }

  for (const tok of sentence.tokens) {
    if (tokenIds.has(tok.id)) {
      issues.push({
        sentenceId: sentence.id,
        severity: 'error',
        message: `Duplicate token id "${tok.id}"`,
      });
    }
    tokenIds.add(tok.id);
    tokenById.set(tok.id, tok);

    if (!tok.isPunctuation) {
      if (!tok.lemma || !tok.pos || !tok.gloss) {
        issues.push({
          sentenceId: sentence.id,
          severity: 'error',
          message: `Token "${tok.id}" (${tok.surface}) missing lemma, pos, or gloss`,
        });
      }
      if (tok.morphemes) {
        for (const morph of tok.morphemes) {
          if (!VALID_MORPHEME_ROLES.has(morph.role)) {
            issues.push({
              sentenceId: sentence.id,
              severity: 'error',
              message: `Token "${tok.id}" (${tok.surface}) has invalid morpheme role "${String(morph.role)}"`,
            });
          }
        }
      }
    }
  }

  const rebuilt = reconstructText(sentence.tokens);
  if (rebuilt !== sentence.text) {
    issues.push({
      sentenceId: sentence.id,
      severity: 'error',
      message: `Reconstructed text mismatch: "${rebuilt}" !== "${sentence.text}"`,
    });
  }

  for (const tok of sentence.tokens) {
    if (tok.linkedTokenIds) {
      for (const linkId of tok.linkedTokenIds) {
        if (linkId === tok.id) {
          issues.push({
            sentenceId: sentence.id,
            severity: 'error',
            message: `Token "${tok.id}" (${tok.surface}) has self-link in linkedTokenIds`,
          });
        } else if (!tokenIds.has(linkId)) {
          issues.push({
            sentenceId: sentence.id,
            severity: 'error',
            message: `Token "${tok.id}" references missing linkedTokenId "${linkId}"`,
          });
        }
      }
    }
  }

  for (const point of sentence.grammarPoints) {
    for (const targetId of point.targetTokenIds) {
      const targetTok = tokenById.get(targetId);
      if (!targetTok) {
        issues.push({
          sentenceId: sentence.id,
          severity: 'error',
          message: `Grammar point "${point.id}" references missing targetTokenId "${targetId}"`,
        });
      } else if (targetTok.isPunctuation) {
        issues.push({
          sentenceId: sentence.id,
          severity: 'error',
          message: `Grammar point "${point.id}" references punctuation token "${targetId}" (${targetTok.surface})`,
        });
      }
    }
  }

  return issues;
}

export function validateCorpus(corpus: Record<string, HuSentence>): ValidationIssue[] {
  const all: ValidationIssue[] = [];
  for (const [key, sentence] of Object.entries(corpus)) {
    if (key !== sentence.id) {
      all.push({
        sentenceId: key,
        severity: 'error',
        message: `Corpus key "${key}" does not match sentence.id "${sentence.id}"`,
      });
    }
    all.push(...validateSentence(sentence));
  }
  return all;
}
