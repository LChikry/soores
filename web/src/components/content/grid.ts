// One column on phones, two on tablets, three on desktops, four from 1600 px.
// useColumns() (ContentFeed) mirrors these breakpoints: change both together.
// In a module of its own so Server Components (the skeleton) can use it without
// importing the card, which is client code.
export const gridClassName =
  'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 wide:grid-cols-4';
