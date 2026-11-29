/** What the app knows about an authentication provider. Nothing vendor-specific lives here. */
export interface AuthProvider {
  signUp(email: string, password: string): Promise<ProviderIdentity>;
  signIn(email: string, password: string): Promise<ProviderSession>;
  /** Returns the identity for a valid token, or null. Must never throw for a bad token. */
  verifyToken(token: string): Promise<ProviderIdentity | null>;
  signOut(token: string): Promise<void>;
  /** Starts a password reset: the provider sends the person a link that opens `redirectTo` with a reset token. Must not reveal whether the email has an account. */
  requestPasswordReset(email: string, redirectTo: string): Promise<void>;
  /** Sets a new password for the person the reset token belongs to. Throws AuthError if the token is bad or expired. */
  resetPassword(token: string, newPassword: string): Promise<{ externalId: string }>;
}

export interface ProviderIdentity {
  externalId: string;
  email: string;
}

export interface ProviderSession extends ProviderIdentity {
  token: string;
  /** Seconds the token stays valid. */
  expiresIn: number;
}

/** The user as the rest of the app sees them. */
export interface AuthedUser {
  id: string;
  email: string;
  displayName: string;
  role: 'resident' | 'admin';
  /** What the person said about themselves: year_round, seasonal, nearby or visitor. Null if never said. */
  residentType: string | null;
  /** Blocked for spam: can sign in and read, but every request that sends something is refused. */
  blocked: boolean;
}

export class AuthError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
