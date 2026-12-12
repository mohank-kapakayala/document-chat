export const LANDING_LABELS = {
  signIn: 'Sign in',
  getStarted: 'Get started',
  heroTitle: 'Ask your documents. See where every answer comes from.',
  heroDescription:
    'Upload contracts, policies, manuals and reports, including long PDFs full of tables, and get answers you can verify.',
  createFreeAccount: 'Create a free account',
} as const;

// `key` picks the pillar's icon in LandingPage.
export const LANDING_PILLARS = [
  {
    key: 'sourced',
    title: 'Every answer is sourced',
    body: "Each claim links to the exact passage and page it came from. If your documents don't say, you're told so instead of getting a guess.",
  },
  {
    key: 'latestVersion',
    title: 'Always the latest version',
    body: "Upload a new version and answers switch to it as soon as it's processed. Older versions are never used.",
  },
  {
    key: 'private',
    title: 'Private by default',
    body: 'Your documents and everything derived from them are visible only to you.',
  },
  {
    key: 'delete',
    title: 'Delete means gone',
    body: 'Deleting a document removes the file, every version, its index and any answers built from it.',
  },
] as const;
