import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';

const LABELED_PERSON_PATTERN =
  /(?:^|[\n;,])[ \t]*(?:Full\s+Name|Customer\s+Name|Applicant\s+Name|Employee\s+Name|Patient\s+Name|Contact\s+Person|Primary\s+Contact|Submitted\s+By|Name|Requester|Applicant|Customer|Patient|Employee)\s*:\s*([A-Za-z][A-Za-z.'-]{1,22}(?:[ \t]+[A-Za-z][A-Za-z.'-]{1,22}){0,2})(?=$|[\r\n,.;:)])/gi;

const HONORIFIC_PERSON_PATTERN =
  /(?<![A-Za-z])(?:Mr\.|Mrs\.|Ms\.|Dr\.|Shri|Smt\.)[ \t]+([A-Z][a-z]{1,22}(?:[ \t]+[A-Z][a-z]{1,22}){0,2})(?=$|[^A-Za-z])/g;

const NON_PERSON_STOPWORDS = new Set([
  'pvt',
  'ltd',
  'limited',
  'inc',
  'corp',
  'llc',
  'llp',
  'solutions',
  'technologies',
  'systems',
  'services',
  'department',
  'support',
  'escalation',
  'ticket',
  'sample',
  'demo',
  'test',
  'admin',
  'server',
  'unknown',
  'not',
  'none',
  'null',
  'nulvyra',
  'email',
  'phone',
  'address',
  'india',
]);

function isPlausibleCapitalizedName(candidate: string): boolean {
  const words = candidate.trim().split(/\s+/);
  if (words.length === 0 || words.length > 3) {
    return false;
  }

  for (const word of words) {
    const clean = word.replace(/[.'-]/g, '');
    if (clean.length < 2) {
      return false;
    }
    if (!/^[A-Z][a-z]+$/.test(clean)) {
      return false;
    }
    if (NON_PERSON_STOPWORDS.has(clean.toLowerCase())) {
      return false;
    }
  }

  return true;
}

export function detectPersonNameCandidates(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];
  const seenSpans = new Set<string>();

  const pushCandidate = (nameValue: string, startIndex: number, note: string) => {
    const trimmed = nameValue.trim();
    if (!isPlausibleCapitalizedName(trimmed)) {
      return;
    }
    const endIndex = startIndex + trimmed.length;
    const spanKey = `${startIndex}:${endIndex}`;
    if (seenSpans.has(spanKey)) {
      return;
    }
    seenSpans.add(spanKey);

    accepted.push({
      entityType: 'person_name',
      entityLabel: 'Person Name',
      detectorSource: 'advanced',
      startIndex,
      endIndex,
      matchedValue: trimmed,
      normalizedIdentityKey: trimmed.toLowerCase().replace(/\s+/g, ' '),
      validationStatus: 'HEURISTIC_CANDIDATE',
      confidenceCategory: 'HEURISTIC_LOW',
      contextInformation: note,
    });
  };

  LABELED_PERSON_PATTERN.lastIndex = 0;
  let labeledMatch: RegExpExecArray | null = LABELED_PERSON_PATTERN.exec(text);
  while (labeledMatch !== null) {
    const nameGroup = labeledMatch[1] ?? '';
    const offset = labeledMatch[0].indexOf(nameGroup);
    pushCandidate(
      nameGroup,
      labeledMatch.index + offset,
      'Experimental opt-in name-label heuristic — verify manually',
    );
    labeledMatch = LABELED_PERSON_PATTERN.exec(text);
  }

  HONORIFIC_PERSON_PATTERN.lastIndex = 0;
  let honorificMatch: RegExpExecArray | null = HONORIFIC_PERSON_PATTERN.exec(text);
  while (honorificMatch !== null) {
    const nameGroup = honorificMatch[1] ?? '';
    const offset = honorificMatch[0].indexOf(nameGroup);
    pushCandidate(
      nameGroup,
      honorificMatch.index + offset,
      'Experimental opt-in honorific name heuristic — verify manually',
    );
    honorificMatch = HONORIFIC_PERSON_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
