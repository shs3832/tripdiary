import type { CardLink, CardLinkInput } from "@/types/trip";

export type CardLinkDraft = { key: string; id?: string; url: string; label: string };

export function draftCardLink(link: CardLink): CardLinkDraft {
  return { key: link.id, id: link.id, url: link.url, label: link.label ?? "" };
}

export function cardLinkHostname(value: string): string | null {
  const url = value.trim();
  if (!/^https?:\/\/[^/\\?#]/i.test(url) || /[\s\u0000-\u001f\u007f]/.test(url)) return null;
  try {
    return new URL(url).hostname || null;
  } catch {
    return null;
  }
}

export function savedLinksMatch(saved: CardLink[], expected: CardLinkInput[], allowGeneratedIds = false) {
  return saved.length === expected.length && saved.every((link, index) => {
    const { id, url, label } = expected[index];
    return (link.id === id || (allowGeneratedIds && id === undefined)) && link.url === url && link.label === label;
  });
}

export function reviewLinkDrafts(drafts: CardLinkDraft[], previous: CardLink[], latest: CardLink[]): CardLinkDraft[] {
  const previousById = new Map(previous.map((link) => [link.id, draftCardLink(link)]));
  const draftById = new Map(drafts.map((draft) => [draft.id, draft]));
  const latestIds = new Set(latest.map((link) => link.id));
  const reviewed = latest.flatMap((link) => {
    const original = previousById.get(link.id);
    const draft = draftById.get(link.id);
    const saved = draftCardLink(link);
    if (!original) return [saved];
    if (!draft) return [];
    return [{
      ...draft,
      url: draft.url === original.url ? saved.url : draft.url,
      label: draft.label === original.label ? saved.label : draft.label,
    }];
  });

  for (const draft of drafts) {
    if (draft.id === undefined) reviewed.push(draft);
    else if (!latestIds.has(draft.id)) {
      const original = previousById.get(draft.id);
      if (original && (draft.url !== original.url || draft.label !== original.label)) {
        reviewed.push({ ...draft, id: undefined });
      }
    }
  }
  return reviewed;
}
