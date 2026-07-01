import { existsSync, renameSync } from "node:fs";
import { spawn } from "node:child_process";
import { join } from "node:path";

const root = process.cwd();
const apiDir = join(root, "app", "api");
const disabledApiDir = join(root, "app", "_api_pages_disabled");

function runNextBuild() {
  return new Promise((resolve, reject) => {
    const child = spawn("npx", ["next", "build"], {
      cwd: root,
      env: {
        ...process.env,
        GITHUB_PAGES: "true"
      },
      stdio: "inherit"
    });

    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`next build exited with code ${code}`));
    });

    child.on("error", reject);
  });
}

let movedApi = false;

try {
  if (existsSync(apiDir)) {
    if (existsSync(disabledApiDir)) {
      throw new Error("app/_api_pages_disabled already exists. Restore or remove it before running the Pages build.");
    }

    renameSync(apiDir, disabledApiDir);
    movedApi = true;
  }

  await runNextBuild();
} finally {
  if (movedApi && existsSync(disabledApiDir)) {
    renameSync(disabledApiDir, apiDir);
  }
}
