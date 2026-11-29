"""Service configuration (read from the environment on each call)."""
import os


def service_token():
    return os.environ.get("ANALYTICS_SERVICE_TOKEN") or None
