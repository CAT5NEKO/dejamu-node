import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawn } from "node:child_process";
import {
  cliPath,
  createFixtureProject,
  removeFixtureProject,
} from "../helpers/project.ts";
import { createSiteFixtureFiles } from "../helpers/site-fixture.ts";

async function waitForServer(url: string): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const response = await fetch(url);
      if (response.status > 0) {
        return;
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error("Server did not start in time");
}

test("serve honors base path and content types", async () => {
  const root = await createFixtureProject("serve", createSiteFixtureFiles());
  const port = 18000 + Math.floor(Math.random() * 1000);
  const child = spawn(
    process.execPath,
    [cliPath, "serve", String(port)],
    {
      cwd: root,
      env: { ...process.env, DEJAMU_BASE: "/repo/" },
      stdio: "pipe",
    },
  );

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForServer(`${baseUrl}/repo/`);

    const rootResponse = await fetch(`${baseUrl}/repo/`);
    assert.equal(rootResponse.status, 200);
    assert.match(rootResponse.headers.get("content-type") ?? "", /text\/html/);

    const redirectResponse = await fetch(`${baseUrl}/repo`, {
      redirect: "manual",
    });
    assert.equal(redirectResponse.status, 308);
    assert.equal(redirectResponse.headers.get("location"), "/repo/");

    const outsideResponse = await fetch(`${baseUrl}/`);
    assert.equal(outsideResponse.status, 404);

    const nestedResponse = await fetch(`${baseUrl}/repo/posts/hello.html`);
    assert.equal(nestedResponse.status, 200);

    const imageResponse = await fetch(
      `${baseUrl}/repo/pages/posts/images/%E7%94%BB%E5%83%8F%20test.png`,
    );
    assert.equal(imageResponse.status, 200);
    assert.match(imageResponse.headers.get("content-type") ?? "", /image\/png/);

    const jsResponse = await fetch(`${baseUrl}/repo/pages/index.js`);
    assert.equal(jsResponse.status, 200);
    assert.match(
      jsResponse.headers.get("content-type") ?? "",
      /javascript/,
    );

    const cssResponse = await fetch(
      `${baseUrl}/repo/assets/highlight.js/github-dark-dimmed.css`,
    );
    assert.equal(cssResponse.status, 200);
    assert.match(cssResponse.headers.get("content-type") ?? "", /text\/css/);
  } finally {
    child.kill("SIGINT");
    await new Promise<void>((resolve) => {
      child.once("exit", () => resolve());
      setTimeout(() => {
        child.kill();
        resolve();
      }, 2000);
    });
    await removeFixtureProject(root);
  }
});
