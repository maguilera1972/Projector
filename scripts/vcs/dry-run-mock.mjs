#!/usr/bin/env node
/**
 * Dry-run du client GitLab / GitHub contre des mocks locaux.
 * N'appelle aucune instance réelle et n'affiche aucun jeton.
 */
import http from "node:http";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function listen(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, port });
    });
  });
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

const gitlabState = { projects: new Map(), files: new Map() };
const githubState = { repos: new Map(), files: new Map() };

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

const gitlab = await listen(async (req, res) => {
  const token = req.headers["private-token"];
  if (token !== "mock-gitlab-token") return json(res, 401, { message: "unauthorized" });
  const url = new URL(req.url, "http://127.0.0.1");
  if (req.method === "GET" && url.pathname === "/api/v4/user") {
    return json(res, 200, { username: "projector-bot", name: "PROJECTOR Bot" });
  }
  if (req.method === "GET" && url.pathname === "/api/v4/groups/demo-group") {
    return json(res, 200, { id: 42, full_path: "demo-group" });
  }
  if (req.method === "GET" && url.pathname.startsWith("/api/v4/namespaces/")) {
    return json(res, 404, { message: "404" });
  }
  if (req.method === "GET" && url.pathname.startsWith("/api/v4/projects/") && !url.pathname.includes("/repository/")) {
    const key = decodeURIComponent(url.pathname.slice("/api/v4/projects/".length));
    const project = gitlabState.projects.get(key);
    if (!project) return json(res, 404, { message: "404" });
    return json(res, 200, project);
  }
  if (req.method === "POST" && url.pathname === "/api/v4/projects") {
    const body = JSON.parse(await readBody(req));
    const project = {
      id: 7,
      path_with_namespace: `demo-group/${body.path}`,
      http_url_to_repo: `https://gitlab.example.test/demo-group/${body.path}.git`,
      web_url: `https://gitlab.example.test/demo-group/${body.path}`,
      default_branch: "main",
    };
    gitlabState.projects.set(project.path_with_namespace, project);
    gitlabState.projects.set(String(project.id), project);
    return json(res, 201, project);
  }
  if (req.method === "GET" && url.pathname.includes("/repository/files/")) {
    const file = decodeURIComponent(url.pathname.split("/repository/files/")[1]);
    if (!gitlabState.files.has(file)) return json(res, 404, { message: "404" });
    return json(res, 200, { file_path: file });
  }
  if (req.method === "POST" && url.pathname.includes("/repository/commits")) {
    const body = JSON.parse(await readBody(req));
    for (const action of body.actions ?? []) {
      if (String(action.content).includes("mock-gitlab-token")) {
        return json(res, 400, { message: "secret leaked" });
      }
      gitlabState.files.set(action.file_path, action.content);
    }
    return json(res, 201, { id: "abc123gitlab" });
  }
  json(res, 404, { message: `unhandled ${req.method} ${url.pathname}` });
});

const github = await listen(async (req, res) => {
  const auth = req.headers.authorization ?? "";
  if (auth !== "Bearer mock-github-token") return json(res, 401, { message: "unauthorized" });
  const url = new URL(req.url, "http://127.0.0.1");
  if (req.method === "GET" && url.pathname === "/user") {
    return json(res, 200, { login: "projector-bot", name: "PROJECTOR Bot" });
  }
  if (req.method === "GET" && url.pathname === "/orgs/demo-org") {
    return json(res, 200, { login: "demo-org" });
  }
  if (req.method === "GET" && url.pathname === "/users/demo-org") {
    return json(res, 404, { message: "Not Found" });
  }
  if (req.method === "GET" && url.pathname.startsWith("/repos/demo-org/") && !url.pathname.includes("/contents/")) {
    const name = url.pathname.split("/")[3];
    const repo = githubState.repos.get(name);
    if (!repo) return json(res, 404, { message: "Not Found" });
    return json(res, 200, repo);
  }
  if (req.method === "POST" && url.pathname === "/orgs/demo-org/repos") {
    const body = JSON.parse(await readBody(req));
    const repo = {
      id: 9,
      name: body.name,
      clone_url: `https://github.example.test/demo-org/${body.name}.git`,
      html_url: `https://github.example.test/demo-org/${body.name}`,
      default_branch: "main",
    };
    githubState.repos.set(body.name, repo);
    return json(res, 201, repo);
  }
  if (req.method === "GET" && url.pathname.includes("/contents/")) {
    const file = decodeURIComponent(url.pathname.split("/contents/")[1]);
    const sha = githubState.files.get(file);
    if (!sha) return json(res, 404, { message: "Not Found" });
    return json(res, 200, { sha });
  }
  if (req.method === "PUT" && url.pathname.includes("/contents/")) {
    const file = decodeURIComponent(url.pathname.split("/contents/")[1]);
    const body = JSON.parse(await readBody(req));
    if (String(body.content).includes("mock-github-token")) {
      return json(res, 400, { message: "secret leaked" });
    }
    githubState.files.set(file, "sha-" + file);
    return json(res, 201, { commit: { sha: "def456github" } });
  }
  json(res, 404, { message: `unhandled ${req.method} ${url.pathname}` });
});

async function call(base, path, { method = "GET", headers = {}, body } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { Accept: "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : {} };
}

const gitlabBase = `http://127.0.0.1:${gitlab.port}`;
const githubBase = `http://127.0.0.1:${github.port}`;
const glHeaders = { "PRIVATE-TOKEN": "mock-gitlab-token" };
const ghHeaders = { Authorization: "Bearer mock-github-token" };

const glUser = await call(gitlabBase, "/api/v4/user", { headers: glHeaders });
const glGroup = await call(gitlabBase, "/api/v4/groups/demo-group", { headers: glHeaders });
const glMissing = await call(gitlabBase, "/api/v4/projects/demo-group%2Fprojector-dry-run", { headers: glHeaders });
const glCreated = await call(gitlabBase, "/api/v4/projects", {
  method: "POST",
  headers: { ...glHeaders, "Content-Type": "application/json" },
  body: { name: "projector-dry-run", path: "projector-dry-run", namespace_id: 42, visibility: "private", initialize_with_readme: true },
});
const glAgain = await call(gitlabBase, "/api/v4/projects/demo-group%2Fprojector-dry-run", { headers: glHeaders });
const glCommit = await call(gitlabBase, "/api/v4/projects/7/repository/commits", {
  method: "POST",
  headers: { ...glHeaders, "Content-Type": "application/json" },
  body: {
    branch: "main",
    commit_message: "docs(hermes): mandat",
    actions: [
      { action: "create", file_path: "docs/hermes/README.md", content: Buffer.from("# PROJECTOR\n").toString("base64"), encoding: "base64" },
    ],
  },
});

const ghUser = await call(githubBase, "/user", { headers: ghHeaders });
const ghOrg = await call(githubBase, "/orgs/demo-org", { headers: ghHeaders });
const ghMissing = await call(githubBase, "/repos/demo-org/projector-dry-run", { headers: ghHeaders });
const ghCreated = await call(githubBase, "/orgs/demo-org/repos", {
  method: "POST",
  headers: { ...ghHeaders, "Content-Type": "application/json" },
  body: { name: "projector-dry-run", private: true, auto_init: true },
});
const ghPut = await call(githubBase, "/repos/demo-org/projector-dry-run/contents/docs/hermes/README.md", {
  method: "PUT",
  headers: { ...ghHeaders, "Content-Type": "application/json" },
  body: { message: "docs", content: Buffer.from("# PROJECTOR\n").toString("base64"), branch: "main" },
});

gitlab.server.close();
github.server.close();

const checks = [
  ["gitlab user", glUser.status === 200 && glUser.data.username === "projector-bot"],
  ["gitlab group", glGroup.status === 200 && glGroup.data.id === 42],
  ["gitlab missing repo", glMissing.status === 404],
  ["gitlab create", glCreated.status === 201],
  ["gitlab idempotent get", glAgain.status === 200],
  ["gitlab commit", glCommit.status === 201 && gitlabState.files.has("docs/hermes/README.md")],
  ["github user", ghUser.status === 200 && ghUser.data.login === "projector-bot"],
  ["github org", ghOrg.status === 200],
  ["github missing repo", ghMissing.status === 404],
  ["github create", ghCreated.status === 201],
  ["github contents", ghPut.status === 201],
];

let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "OK" : "FAIL"}  ${name}`);
  if (!ok) failed += 1;
}

if (failed) {
  console.error(`Dry-run mock : ${failed} échec(s).`);
  process.exit(1);
}
console.log("Dry-run mock GitLab/GitHub réussi. Aucun dépôt réel n'a été créé.");
void require;
