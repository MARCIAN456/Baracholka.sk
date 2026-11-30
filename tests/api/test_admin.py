import uuid
from datetime import date

import pytest

from app.models.item import Item
from app.models.payments import Payout
from app.models.user import User
from tests.helpers import register_and_login, send_packeta

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "adminpass123"


@pytest.fixture
def admin_user(client, db):
    register_and_login(client, ADMIN_EMAIL, ADMIN_PASSWORD)
    user = db.query(User).filter(User.email == ADMIN_EMAIL).one()
    user.role = "ADMIN"
    db.commit()
    return user


def login(admin_client, email, password):
    return admin_client.post("/admin/login", data={"username": email, "password": password}, follow_redirects=False)


@pytest.fixture
def logged_in_admin(admin_client, admin_user):
    assert login(admin_client, ADMIN_EMAIL, ADMIN_PASSWORD).status_code == 302
    return admin_client


@pytest.fixture
def pending_payout(client, db, paid_order):
    send_packeta(client, paid_order.delivery["tracking_number"], 7)
    return db.query(Payout).one()


def test_admin_requires_login(admin_client):
    response = admin_client.get("/admin/", follow_redirects=False)

    assert response.status_code in (302, 303)
    assert "/admin/login" in response.headers["location"]


def test_regular_user_cannot_login(client, admin_client, buyer_headers):
    login(admin_client, "buyer@example.com", "password123")

    response = admin_client.get("/admin/", follow_redirects=False)

    assert response.status_code in (302, 303)


def test_wrong_password_cannot_login(admin_client, admin_user):
    login(admin_client, ADMIN_EMAIL, "wrongpass1")

    assert admin_client.get("/admin/", follow_redirects=False).status_code in (302, 303)


def test_admin_can_login(logged_in_admin):
    response = logged_in_admin.get("/admin/")

    assert response.status_code == 200


def test_admin_loses_access_when_role_removed(logged_in_admin, db, admin_user):
    admin_user.role = "USER"
    db.commit()

    response = logged_in_admin.get("/admin/", follow_redirects=False)

    assert response.status_code in (302, 303)


def test_public_api_has_no_admin(client):
    assert client.get("/admin/").status_code == 404


def test_admin_cannot_edit_payments(logged_in_admin, paid_order, db):
    from app.models.payments import Payment
    payment_id = db.query(Payment).one().id

    response = logged_in_admin.get(f"/admin/payment/edit/{payment_id}", follow_redirects=False)

    assert response.status_code in (403, 404)


def test_mark_payout_paid(logged_in_admin, db, pending_payout):
    response = logged_in_admin.get(f"/admin/payout/action/mark-paid?pks={pending_payout.id}", follow_redirects=False)

    assert response.status_code == 302
    db.expire_all()
    payout = db.query(Payout).one()
    assert payout.status == "paid"
    assert payout.paidAt == date.today()


def test_rejected_payout_cannot_be_marked_paid(logged_in_admin, db, pending_payout):
    logged_in_admin.get(f"/admin/payout/action/reject?pks={pending_payout.id}")
    logged_in_admin.get(f"/admin/payout/action/mark-paid?pks={pending_payout.id}")

    db.expire_all()
    assert db.query(Payout).one().status == "rejected"


def test_payout_action_requires_login(admin_client, db, pending_payout):
    admin_client.get(f"/admin/payout/action/mark-paid?pks={pending_payout.id}")

    db.expire_all()
    assert db.query(Payout).one().status == "pending"


def test_accept_and_reject_item(logged_in_admin, db, item):
    logged_in_admin.get(f"/admin/item/action/accept?pks={item['id']}")
    db.expire_all()
    assert db.get(Item, uuid.UUID(item["id"])).status == "accepted"

    logged_in_admin.get(f"/admin/item/action/reject?pks={item['id']}")
    db.expire_all()
    assert db.get(Item, uuid.UUID(item["id"])).status == "rejected"
