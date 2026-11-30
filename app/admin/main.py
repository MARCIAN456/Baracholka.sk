"""Admin panel – samostatná aplikácia (port 8001), oddelená od verejného API."""
from fastapi import FastAPI
from sqladmin import Admin
from sqlalchemy.orm import sessionmaker

from app.admin.auth import AdminAuth
from app.admin.views import ALL_VIEWS
from app.core.config import settings
from app.core.database import SessionLocal
from app.models import user, item, image, delivery, payments  # noqa: F401  (registrácia modelov)


def create_admin_app(session_maker: sessionmaker = SessionLocal) -> FastAPI:
    if not settings.ADMIN_SECRET_KEY:
        raise RuntimeError("ADMIN_SECRET_KEY is not set (see .env.example)")

    app = FastAPI(title="Baracholka Admin", docs_url=None, redoc_url=None, openapi_url=None)

    admin = Admin(
        app,
        session_maker=session_maker,
        title="Baracholka Admin",
        authentication_backend=AdminAuth(
            session_maker=session_maker,
            secret_key=settings.ADMIN_SECRET_KEY,
            https_only=settings.ADMIN_HTTPS_ONLY,
        ),
    )
    for view in ALL_VIEWS:
        admin.add_view(view)

    return app


app = create_admin_app()
