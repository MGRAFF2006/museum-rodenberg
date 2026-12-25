import React from 'react';
import { Link } from 'react-router-dom';
import { Tag } from 'lucide-react';
import type { Artifact, Exhibition } from '../types';

export const hasTheme = (theme: string) => ({ tags }: Exhibition | Artifact) => !!tags?.includes(theme);

/** Themes that connect at least two entries, the most frequent first. */
export function sharedThemes(items: (Exhibition | Artifact)[]) {
  const counts = new Map<string, number>();
  for (const theme of items.flatMap(({ tags }) => [...new Set(tags)])) counts.set(theme, (counts.get(theme) ?? 0) + 1);
  return [...counts].filter(([, count]) => count > 1)
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b, 'de'))
    .map(([theme]) => theme);
}

/** Leads to everything with the same tag. Tags are stored once, in German. */
export const ThemeLink: React.FC<{ theme: string }> = ({ theme }) => (
  <Link to={`/search?${new URLSearchParams({ theme })}`} lang="de" className="tag tag-accent hover:underline focus-ring-sm">
    <Tag className="h-3 w-3 mr-1" aria-hidden="true" />
    {theme}
  </Link>
);
