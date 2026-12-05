from __future__ import annotations

import os
import shutil
import subprocess
import sys
import time
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
VENV = BACKEND / ".venv"
VENV_PYTHON = VENV / (
    Path("Scripts/python.exe") if os.name == "nt" else Path("bin/python")
)


def configured_port(name: str, default: int) -> int:
    try:
        port = int(os.environ.get(name, default))
    except ValueError as error:
        raise SystemExit(f"{name} must be a valid port number.") from error
    if not 1 <= port <= 65535:
        raise SystemExit(f"{name} must be between 1 and 65535.")
    return port


def api_url_from_env_file() -> str | None:
    local_env = FRONTEND / ".env.local"
    if not local_env.exists():
        return None
    for line in local_env.read_text(encoding="utf-8").splitlines():
        key, separator, value = line.partition("=")
        if separator and key.strip() == "NEXT_PUBLIC_API_URL":
            return value.strip().strip("\"'")
    return None


def run_setup() -> None:
    if sys.version_info < (3, 11):
        raise SystemExit("Python 3.11 or newer is required.")
    node = shutil.which("node")
    if node is None or shutil.which("npm") is None:
        raise SystemExit("Node.js 18.17 or newer and npm are required.")
    node_version = subprocess.run(
        [node, "--version"],
        capture_output=True,
        check=False,
        text=True,
    )
    if node_version.returncode != 0:
        raise SystemExit("Unable to determine the installed Node.js version.")
    version_parts = node_version.stdout.strip().removeprefix("v").split(".")
    if len(version_parts) < 2 or not all(
        part.isdigit() for part in version_parts[:2]
    ):
        raise SystemExit("Unable to determine the installed Node.js version.")
    node_major, node_minor = (int(part) for part in version_parts[:2])
    if node_major < 18 or (node_major == 18 and node_minor < 17):
        raise SystemExit("Node.js 18.17 or newer is required.")

    if not VENV_PYTHON.exists():
        subprocess.run([sys.executable, "-m", "venv", str(VENV)], check=True)

    backend_ready = subprocess.run(
        [
            str(VENV_PYTHON),
            "-c",
            "import fastapi, sqlalchemy, uvicorn",
        ],
        cwd=BACKEND,
        check=False,
    )
    if backend_ready.returncode:
        subprocess.run(
            [
                str(VENV_PYTHON),
                "-m",
                "pip",
                "install",
                "-r",
                str(BACKEND / "requirements.txt"),
            ],
            check=True,
        )

    if not (FRONTEND / "node_modules").is_dir():
        subprocess.run(["npm", "ci"], cwd=FRONTEND, check=True)

    local_env = FRONTEND / ".env.local"
    if not local_env.exists():
        shutil.copyfile(FRONTEND / ".env.example", local_env)


def stop_processes(processes: list[subprocess.Popen[bytes]]) -> None:
    for process in processes:
        if process.poll() is None:
            process.terminate()
    for process in processes:
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def main() -> int:
    run_setup()
    node = shutil.which("node")
    if node is None:
        raise SystemExit("Node.js could not be found.")
    api_port = configured_port("API_PORT", 8000)
    frontend_port = configured_port("FRONTEND_PORT", 3000)
    environment = os.environ.copy()
    environment["API_PORT"] = str(api_port)
    environment["FRONTEND_PORT"] = str(frontend_port)
    environment["NEXT_PUBLIC_API_URL"] = (
        environment.get("NEXT_PUBLIC_API_URL")
        or (
            f"http://localhost:{api_port}"
            if "API_PORT" in os.environ
            else api_url_from_env_file()
        )
        or f"http://localhost:{api_port}"
    )

    processes: list[subprocess.Popen[bytes]] = []
    try:
        processes.append(
            subprocess.Popen(
                [
                    str(VENV_PYTHON),
                    "-m",
                    "uvicorn",
                    "app.main:app",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    str(api_port),
                ],
                cwd=BACKEND,
                env=environment,
            )
        )
        processes.append(
            subprocess.Popen(
                [
                    node,
                    "node_modules/next/dist/bin/next",
                    "dev",
                    "--hostname",
                    "127.0.0.1",
                    "--port",
                    str(frontend_port),
                ],
                cwd=FRONTEND,
                env=environment,
            )
        )
        print(f"Backend:  http://localhost:{api_port}/docs")
        print(f"Frontend: http://localhost:{frontend_port}")

        while True:
            for process in processes:
                exit_code = process.poll()
                if exit_code is not None:
                    return exit_code
            time.sleep(0.25)
    except KeyboardInterrupt:
        return 0
    finally:
        stop_processes(processes)


if __name__ == "__main__":
    raise SystemExit(main())
