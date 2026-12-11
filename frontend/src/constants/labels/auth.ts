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
  previewNotice:
    'Preview build: your account is real, but documents and chats are sample data that stay in this browser tab.',
} as const;

export const AUTH_VALIDATION_MESSAGES = {
  enterName: 'Enter your name',
  enterValidEmail: 'Enter a valid email address',
  enterPassword: 'Enter your password',
  passwordTooShort: (min: number) => `Use at least ${min} characters`,
  passwordTooLong: (max: number) => `Use at most ${max} characters`,
} as const;
