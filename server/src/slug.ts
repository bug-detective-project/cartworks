/**
 * The address part of a name: "Chef's Knife, 8 in" is chefs-knife-8-in. Everything in the name
 * counts, so "Dinner Plates, set of 4" and "Dinner Plates, set of 8" are two addresses.
 */
export const slugOf = (name: string): string =>
  name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/'/g, '')
    .replace(/(\d)\.(\d)/g, '$1-$2')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
