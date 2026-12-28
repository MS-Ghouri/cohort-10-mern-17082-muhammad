export const sections = {
  all: 'All notes',
  favorites: 'Favorites',
  archive: 'Archive',
  trash: 'Trash',
};

export function sectionOf(params: URLSearchParams) {
  const section = params.get('section');
  return section === 'favorites' || section === 'archive' || section === 'trash' ? section : 'all';
}
export function replaceFilters(params: URLSearchParams, changes: Record<string, string>) {
  const next = new URLSearchParams(params);
  next.delete('page');
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
}

export const labels = {
  text: 'Text',
  checklist: 'Checklist',
  idea: 'Idea',
  journal: 'Journal',
  meeting: 'Meeting',
};
