from fastapi import Header, HTTPException, status

from app.config import settings


async def require_service_auth(
    x_service_secret: str = Header(..., alias="x-service-secret"),
    x_user_id: str = Header(..., alias="x-user-id"),
) -> str:
    """
    Validates the shared service secret sent by the Next.js proxy.
    Returns the authenticated user ID.
    The Next.js API route validates the Better Auth session BEFORE calling us,
    then forwards the user ID + service secret here.
    """
    if x_service_secret != settings.service_secret:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid service credentials",
        )
    if not x_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing user identity",
        )
    return x_user_id
