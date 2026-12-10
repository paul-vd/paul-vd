// Profile hero for github.com/paul-vd: an agent-session terminal with live stats.
// Writes terminal-dark.svg and terminal-light.svg: GITHUB_TOKEN=... node card.mjs
import { writeFileSync } from "node:fs";

const LOGIN = "paul-vd";

const QUERY = `
  query ($login: String!) {
    user(login: $login) {
      createdAt
      contributionsCollection { contributionCalendar { totalContributions } }
    }
  }
`;

const THEMES = {
  dark: { bg: "#0d1117", panel: "#161b22", border: "#30363d", fg: "#e6edf3", mute: "#8b949e", accent: "#d2a8ff", green: "#7ee787", blue: "#79c0ff", orange: "#ffa657" },
  light: { bg: "#ffffff", panel: "#f6f8fa", border: "#d0d7de", fg: "#1f2328", mute: "#59636e", accent: "#8250df", green: "#1a7f37", blue: "#0969da", orange: "#bc4c00" },
};

const MONO = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,monospace";

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const fmt = (n) => (n >= 10000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : n.toLocaleString("en-US"));

const fetchStats = async () => {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, "User-Agent": "profile-card" },
    body: JSON.stringify({ query: QUERY, variables: { login: LOGIN } }),
    signal: AbortSignal.timeout(10000),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(body.errors?.[0]?.message ?? `GitHub API ${res.status}`);
  const u = body.data.user;
  return {
    since: new Date(u.createdAt).getUTCFullYear(),
    contributions: u.contributionsCollection.contributionCalendar.totalContributions,
  };
};

const renderTerminal = (stats, t) => {
  // Each line is a list of [text, colour, extraClass?] segments.
  const lines = [
    [["~/paul ", t.mute], ["$ ", t.green], ['claude "introduce yourself, briefly"', t.fg]],
    [],
    [["⏺ ", t.accent], ["Paul van Dyk", t.fg], [" · Software engineer · France", t.mute]],
    [["  ⎿ ", t.mute], ["Builds web platforms in TypeScript, currently at ", t.fg], ["Kenai", t.orange]],
    [["  ⎿ ", t.mute], ["Full stack: React and Next.js up front, Node and AWS behind", t.fg]],
    [["  ⎿ ", t.mute], ["Builds the tooling too: ", t.fg], ["CI · monorepos · agent workflows", t.blue]],
    // "2,300+ PRs" is a hand-set floor (2,319 on 2026-12-10, private repos included).
    // A live total needs a token that can read every work repo.
    ...(stats
      ? [[["  ⎿ ", t.mute], [`${fmt(stats.contributions)} contributions in the past year · 2,300+ PRs · on GitHub since ${stats.since}`, t.fg]]]
      : []),
    [],
    [["⏺ ", t.green], ["Done. ", t.fg], ["Smallest diff that works.", t.mute]],
    [["~/paul ", t.mute], ["$ ", t.green], ["▍", t.fg, "c"]],
  ];
  const w = 840;
  const lh = 24;
  const top = 64;
  const h = top + lh * (lines.length - 1) + 22;
  const rows = lines
    .map((segs, i) => {
      const spans = segs
        .map(([s, col, cls]) => `<tspan fill="${col}"${cls ? ` class="${cls}"` : ""}>${esc(s)}</tspan>`)
        .join("");
      return `<text x="28" y="${top + i * lh}" xml:space="preserve">${spans}</text>`;
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Paul van Dyk: software engineer in France, building web platforms in TypeScript">
<style>text{font:15px ${MONO}} .c{animation:b 1.1s steps(1) infinite} @keyframes b{50%{opacity:0}}</style>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>
<path d="M.5 36V12.5a12 12 0 0 1 12-12h${w - 25}a12 12 0 0 1 12 12V36z" fill="${t.panel}"/>
<line x1="0" y1="36" x2="${w}" y2="36" stroke="${t.border}"/>
<circle cx="22" cy="18" r="6" fill="#ff5f57"/><circle cx="42" cy="18" r="6" fill="#febc2e"/><circle cx="62" cy="18" r="6" fill="#28c840"/>
<text x="${w / 2}" y="23" text-anchor="middle" style="font:12px ${MONO}" fill="${t.mute}">paul-vd — agent session</text>
${rows}
</svg>`;
};

// Any failure throws: the job fails and the last committed SVGs stay on the profile.
const stats = await fetchStats();
for (const [name, theme] of Object.entries(THEMES)) writeFileSync(`terminal-${name}.svg`, renderTerminal(stats, theme));
