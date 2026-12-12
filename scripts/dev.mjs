import { spawn } from "node:child_process";
const processes = [
  ["--env-file=.env", "--watch", "server/start.ts"],
  ["node_modules/vite/bin/vite.js"],
].map((args) => spawn(process.execPath, args, { stdio: "inherit" }));
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of processes) child.kill();
  process.exitCode = code;
}
for (const child of processes) child.once("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop(0));
