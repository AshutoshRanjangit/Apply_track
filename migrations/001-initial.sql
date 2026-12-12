CREATE TABLE "user" (id text PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE, "emailVerified" boolean NOT NULL DEFAULT false, image text, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now());
CREATE TABLE session (id text PRIMARY KEY, "expiresAt" timestamptz NOT NULL, token text NOT NULL UNIQUE, "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL, "ipAddress" text, "userAgent" text, "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE);
CREATE INDEX session_owner ON session("userId");
CREATE TABLE account (id text PRIMARY KEY, "accountId" text NOT NULL, "providerId" text NOT NULL, "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, scope text, password text, "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL);
CREATE INDEX account_owner ON account("userId");
CREATE TABLE verification (id text PRIMARY KEY, identifier text NOT NULL, value text NOT NULL, "expiresAt" timestamptz NOT NULL, "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL);
CREATE INDEX verification_identifier ON verification(identifier);
CREATE TABLE applications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
 company varchar(120) NOT NULL CHECK (length(trim(company)) > 0), role varchar(160) NOT NULL CHECK (length(trim(role)) > 0),
 status text NOT NULL CHECK (status IN ('saved','applied','assessment','interview','offer','rejected','withdrawn')),
 job_url varchar(2048), location varchar(160), work_mode text NOT NULL DEFAULT 'unspecified' CHECK(work_mode IN ('remote','hybrid','onsite','unspecified')),
 applied_on date, next_action varchar(160), next_action_at timestamptz, notes varchar(5000), sample_key text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,sample_key), CHECK ((status='saved')=(applied_on IS NULL)),
 CHECK ((next_action IS NULL)=(next_action_at IS NULL)), CHECK (next_action IS NULL OR length(trim(next_action))>0),
 CHECK (status NOT IN ('rejected','withdrawn') OR next_action IS NULL)
);
CREATE INDEX applications_recent ON applications(user_id,updated_at DESC);
CREATE INDEX applications_stage ON applications(user_id,status);
CREATE INDEX applications_deadline ON applications(user_id,next_action_at) WHERE next_action_at IS NOT NULL;
