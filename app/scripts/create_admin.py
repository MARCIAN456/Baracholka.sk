import sys

from app.admin.auth import ADMIN_ROLE
from app.core.database import SessionLocal
from app.models import user, item, image, delivery, payments  # noqa
from app.models.user import User


def promote_to_admin(email: str) -> int:
    with SessionLocal() as db:
        found = db.query(User).filter(User.email == email).first()
        if not found:
            print(f"User {email} not found. Register first via /api/v1/auth/register.")
            return 1
        found.role = ADMIN_ROLE
        db.commit()
        print(f"{email} is now an admin.")
        return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python -m app.scripts.create_admin <email>")
        sys.exit(2)
    sys.exit(promote_to_admin(sys.argv[1]))
