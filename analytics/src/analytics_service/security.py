"""Service-to-service authentication via a shared token header."""
import hmac

from fastapi import Header, HTTPException

from .config import service_token


def require_service_token(x_service_token: str | None = Header(default=None)) -> None:
    expected = service_token()
    if expected is None:
        raise HTTPException(status_code=503, detail="service not configured")
    if x_service_token is None or not hmac.compare_digest(
        x_service_token.encode(), expected.encode()
    ):
        raise HTTPException(status_code=401, detail="invalid or missing service token")
