from sqladmin.authentication import AuthenticationBackend
from sqlalchemy.orm import sessionmaker
from starlette.requests import Request

from app.core.security import verify_password
from app.models.user import User

ADMIN_ROLE = "ADMIN"


class AdminAuth(AuthenticationBackend):
    """Prihlásenie do admin panelu emailom a heslom používateľa s rolou ADMIN.

    Rola sa overuje pri každej požiadavke, takže odobratie roly v databáze
    okamžite ukončí prístup aj už prihláseného administrátora.
    """

    def __init__(self, session_maker: sessionmaker, secret_key: str, https_only: bool = False):
        super().__init__(secret_key=secret_key, https_only=https_only, same_site="strict")
        self.session_maker = session_maker

    async def login(self, request: Request) -> bool:
        form = await request.form()
        email = str(form.get("username", "")).strip()
        password = str(form.get("password", ""))

        with self.session_maker() as db:
            user = db.query(User).filter(User.email == email).first()
            if not user or user.role != ADMIN_ROLE or not verify_password(user.password, password):
                return False
            request.session.clear()
            request.session["user_id"] = str(user.id)
        return True

    async def logout(self, request: Request) -> bool:
        request.session.clear()
        return True

    async def authenticate(self, request: Request) -> bool:
        user_id = request.session.get("user_id")
        if not user_id:
            return False

        with self.session_maker() as db:
            user = db.query(User).filter(User.id == _to_uuid(user_id)).first()
            if not user or user.role != ADMIN_ROLE:
                request.session.clear()
                return False
        return True


def _to_uuid(value: str):
    import uuid
    try:
        return uuid.UUID(value)
    except ValueError:
        return None
