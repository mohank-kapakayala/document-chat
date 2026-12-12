export const AUTH_LABELS = {
  loginTitle: 'Welcome back',
  loginSubtitle: 'Sign in to your documents.',
  signupTitle: 'Create your account',
  signupSubtitle: 'Upload documents and ask them anything.',
  name: 'Name',
  email: 'Email',
  password: 'Password',
  passwordHint: 'At least 10 characters.',
  signIn: 'Sign in',
  createAccount: 'Create account',
  newHere: 'New here? ',
  createAnAccount: 'Create an account',
  alreadyHaveAccount: 'Already have an account? ',
} as const;

export const AUTH_VALIDATION_MESSAGES = {
  enterName: 'Enter your name',
  enterValidEmail: 'Enter a valid email address',
  enterPassword: 'Enter your password',
  passwordTooShort: (min: number) => `Use at least ${min} characters`,
  passwordTooLong: (max: number) => `Use at most ${max} characters`,
} as const;

export const DELETE_ACCOUNT_LABELS = {
  title: 'Delete your account?',
  removes: 'This permanently removes your account and everything in it:',
  documents: 'every document, version and search index',
  chats: 'every chat and answer',
  cannotUndo: "This can't be undone.",
  password: 'Password',
  passwordHint: 'Enter your password to confirm.',
  confirm: 'Delete account',
  failed: "Couldn't delete your account. Try again.",
} as const;
