import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"

# Load environment
load_dotenv(dotenv_path=ENV_PATH)

class Settings:
    @property
    def gemini_api_key(self) -> str:
        return os.getenv("GEMINI_API_KEY", "").strip()

    @property
    def hh_access_token(self) -> str:
        return os.getenv("HH_ACCESS_TOKEN", "").strip()

    @property
    def user_agent(self) -> str:
        return os.getenv(
            "HH_USER_AGENT",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
        )

    def update_keys(self, gemini_key: str | None = None, hh_token: str | None = None):
        existing_env = {}
        if ENV_PATH.exists():
            for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
                if "=" in line and not line.startswith("#"):
                    k, v = line.split("=", 1)
                    existing_env[k.strip()] = v.strip()

        if gemini_key is not None:
            existing_env["GEMINI_API_KEY"] = gemini_key.strip()
            os.environ["GEMINI_API_KEY"] = gemini_key.strip()

        if hh_token is not None:
            existing_env["HH_ACCESS_TOKEN"] = hh_token.strip()
            os.environ["HH_ACCESS_TOKEN"] = hh_token.strip()

        lines = [f"{k}={v}" for k, v in existing_env.items()]
        ENV_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")

settings = Settings()
