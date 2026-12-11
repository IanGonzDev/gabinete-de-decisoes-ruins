(function () {
  "use strict";

  const config = window.GabineteConfig;
  const local = location.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const demo = local && new URLSearchParams(location.search).get("demo") === "1";
  const storageKey = "gabinete-auth-" + location.pathname.replace(/index\.html$/, "");
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.supabaseUrl)
    && /^sb_publishable_[A-Za-z0-9_-]+$/.test(config.supabaseKey);
  const sessionStorageAdapter = {
    getItem: (key) => localStorage.getItem(key),
    setItem(key, value) {
      if (key === storageKey) {
        const { provider_token, provider_refresh_token, ...session } = JSON.parse(value);
        localStorage.setItem(key, JSON.stringify(session));
      } else {
        localStorage.setItem(key, value);
      }
    },
    removeItem: (key) => localStorage.removeItem(key)
  };
  let clientPromise;

  function client() {
    if (!configured) return Promise.reject(new Error("not_configured"));
    clientPromise ??= import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm")
      .then(({ createClient }) => createClient(config.supabaseUrl, config.supabaseKey, {
        auth: {
          flowType: "pkce", autoRefreshToken: true, persistSession: true, detectSessionInUrl: false,
          storage: sessionStorageAdapter, storageKey
        }
      }))
      .catch((error) => { clientPromise = undefined; throw error; });
    return clientPromise;
  }

  async function login() {
    const api = await client();
    const redirect = new URL(location.href);
    redirect.search = "";
    redirect.hash = "";
    const { error } = await api.auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: redirect.href, scopes: "identify guilds.members.read" }
    });
    if (error) throw error;
  }

  async function logout() {
    const api = await client();
    try {
      await api.auth.signOut({ scope: "local" });
    } finally {
      localStorage.removeItem(storageKey);
    }
  }

  async function rpc(name, args) {
    const api = await client();
    const { data, error } = await api.rpc("gabinete_" + name, args);
    if (error) throw error;
    return data;
  }

  async function verify(session) {
    if (!session?.provider_token) throw new Error("discord_token_required");
    const response = await fetch(config.supabaseUrl + "/functions/v1/verify-discord", {
      method: "POST", signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: "Bearer " + session.access_token,
        apikey: config.supabaseKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ accessToken: session.provider_token })
    });
    if (!response.ok) {
      const message = await response.json().catch(() => ({}));
      throw new Error(message.error || "verification_unavailable");
    }
  }

  async function initialState() {
    if (!configured) throw new Error("not_configured");
    const url = new URL(location.href);
    /* Convidado sem sessão salva nem retorno do OAuth: não carrega o cliente do Supabase. */
    if (!localStorage.getItem(storageKey) && !url.searchParams.has("code") && !url.searchParams.has("error")
      && !new URLSearchParams(url.hash.slice(1)).has("error")) {
      throw new Error("session_required");
    }
    const api = await client();
    if (url.searchParams.has("error") || new URLSearchParams(url.hash.slice(1)).has("error")) {
      history.replaceState(null, "", url.pathname);
      throw new Error("oauth_cancelled");
    }
    const code = url.searchParams.get("code");
    if (code) {
      history.replaceState(null, "", url.pathname + url.hash);
      const { data, error } = await api.auth.exchangeCodeForSession(code);
      if (error) throw new Error("invalid_session");
      try {
        await verify(data.session);
      } catch (error) {
        await logout().catch(() => {});
        throw error;
      }
    } else {
      const { data, error } = await api.auth.getSession();
      if (error || !data.session) throw new Error("session_required");
    }
    return rpc("snapshot");
  }

  window.GabineteBackend = { demo, local, configured, login, logout, rpc, initialState };
})();
