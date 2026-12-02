/**
 * Manda o token da sessão (ph_token_acc) em toda chamada à API e trata sessão vencida.
 *
 * Importado antes de tudo em main.tsx. Envolve o window.fetch:
 *  - chamada para VITE_API_URL sem Authorization → recebe `Authorization: Bearer <token>`;
 *  - resposta 401 da API com token guardado → limpa a sessão e volta para /auth
 *    (token vencido ou inválido). Sem token guardado, não redireciona, para não
 *    atrapalhar as páginas que funcionam sem login (cadastro, cartão por link).
 *
 * O Admin e a IA já mandam o header na mão; esses não são alterados.
 */
import posthog from "./posthog";

const API = (import.meta.env.VITE_API_URL as string | undefined) ?? "";
const TOKEN_KEY = "ph_token_acc";

// Rotas em que 401 faz parte do fluxo (login errado, token de auto-login vencido).
const SEM_REDIRECIONAR = ["/users/auth", "/users/auto-login", "/users/token/"];

function lerToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function urlDe(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

// Mesma origem (esquema + host + porta) e mesmo começo de caminho. `startsWith` puro
// deixaria passar "https://api.exemplo.com.atacante.net".
function ehApi(url: string): boolean {
  if (API === "") return false;
  try {
    const alvo = new URL(url, window.location.href);
    const api = new URL(API, window.location.href);
    const base = api.pathname.endsWith("/") ? api.pathname : api.pathname + "/";
    return (
      alvo.origin === api.origin &&
      (alvo.pathname === api.pathname || alvo.pathname.startsWith(base))
    );
  } catch {
    return false;
  }
}

function sessaoVencida(url: string) {
  if (SEM_REDIRECIONAR.some((p) => url.includes(p))) return;
  if (!lerToken()) return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    posthog.reset();
  } catch {
    /* sem storage, segue */
  }
  if (!window.location.pathname.startsWith("/auth")) {
    window.location.assign("/auth");
  }
}

let instalado = false;

export function instalarAuthFetch() {
  if (typeof window === "undefined" || instalado) return;
  const original = window.fetch.bind(window);
  instalado = true;

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = urlDe(input);
    if (!ehApi(url)) return original(input, init);

    const token = lerToken();
    let req: RequestInfo | URL = input;
    let opts: RequestInit | undefined = init;
    let tokenInjetado = false;
    if (token) {
      const headers = new Headers(
        init?.headers ?? (input instanceof Request ? input.headers : undefined),
      );
      if (!headers.has("Authorization")) {
        headers.set("Authorization", `Bearer ${token}`);
        tokenInjetado = true;
        if (input instanceof Request && !init) {
          req = new Request(input, { headers });
        } else {
          opts = { ...init, headers };
        }
      }
    }

    const resposta = await original(req, opts);
    // Só derruba a sessão quando o 401 veio do token guardado (não de um header
    // mandado na mão, como no Admin).
    if (resposta.status === 401 && tokenInjetado) sessaoVencida(url);
    return resposta;
  };
}

export function cabecalhoAuth(): Record<string, string> {
  const token = lerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

instalarAuthFetch();
