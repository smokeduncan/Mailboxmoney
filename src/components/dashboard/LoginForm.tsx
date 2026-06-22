import { loginDashboard } from "@/app/login/actions";

const REP_OPTIONS = [
  "benjamin-smokovich",
  "sofia-r",
  "diego-m",
  "marcus-l",
  "aisha-k",
];

const ERROR_MESSAGES: Record<string, string> = {
  "invalid-token": "Invalid access token.",
  "missing-rep": "Choose a rep profile.",
  "rep-not-found": "Rep profile not found.",
};

type LoginFormProps = {
  errorCode?: string;
  nextPath: string;
};

export function LoginForm({ errorCode, nextPath }: LoginFormProps) {
  const error = errorCode ? ERROR_MESSAGES[errorCode] ?? "Login failed." : null;
  const accessTokenRequired = Boolean(process.env.DASHBOARD_ACCESS_TOKEN?.trim());

  return (
    <form className="login-card" action={loginDashboard}>
      <h1>Rep dashboard login</h1>
      <p>
        Pick your rep profile
        {accessTokenRequired ? (
          <>
            , enter the dashboard access token from your <code>.env.local</code> file,
          </>
        ) : (
          " "
        )}
        then open the Master Dashboard.
      </p>

      {error ? <p className="login-error">{error}</p> : null}

      <input type="hidden" name="next" value={nextPath} />

      <div className="login-field">
        <label htmlFor="repSlug">Rep profile</label>
        <select id="repSlug" name="repSlug" defaultValue={REP_OPTIONS[0] ?? ""}>
          {REP_OPTIONS.map((slug) => (
            <option key={slug} value={slug}>
              {slug}
            </option>
          ))}
        </select>
      </div>

      <div className="login-field">
        <label htmlFor="accessToken">Access token</label>
        <input
          id="accessToken"
          name="accessToken"
          type="password"
          placeholder="From DASHBOARD_ACCESS_TOKEN in .env.local"
          autoComplete="current-password"
          required={accessTokenRequired}
        />
      </div>

      <button type="submit" className="dashboard-btn dashboard-btn-primary">
        Open dashboard
      </button>
    </form>
  );
}
