import uuid

import pytest

from app.models.delivery import Delivery
from app.models.item import Item
from app.models.payments import Payment, Payout
from app.models.user import User
from tests.helpers import register_and_login

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "adminpass123"


@pytest.fixture
def admin(client, db, admin_client):
    register_and_login(client, ADMIN_EMAIL, ADMIN_PASSWORD)
    db.query(User).filter(User.email == ADMIN_EMAIL).one().role = "ADMIN"
    db.commit()
    response = admin_client.post("/admin/login", data={"username": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
                                 follow_redirects=False)
    assert response.status_code == 302
    return admin_client


def delivery_status(db, delivery_id):
    db.expire_all()
    return db.get(Delivery, uuid.UUID(delivery_id)).status


def run_action(admin, name, pk):
    return admin.get(f"/admin/delivery/action/{name}?pks={pk}", follow_redirects=False)


@pytest.mark.parametrize("page", ["user", "item", "payment", "payout", "delivery"])
def test_list_pages_render(admin, paid_order, page):
    assert admin.get(f"/admin/{page}/list").status_code == 200


def test_delivery_detail_page_renders(admin, paid_order):
    assert admin.get(f"/admin/delivery/details/{paid_order.delivery['id']}").status_code == 200


def test_full_delivery_flow_from_admin(admin, db, paid_order):
    pk = paid_order.delivery["id"]

    assert run_action(admin, "in-transit", pk).status_code == 302
    assert delivery_status(db, pk) == "in_transit"

    assert run_action(admin, "ready-for-pickup", pk).status_code == 302
    assert delivery_status(db, pk) == "ready_for_pickup"

    assert run_action(admin, "delivered", pk).status_code == 302
    assert delivery_status(db, pk) == "delivered"
    assert db.query(Payment).one().status == "completed"
    assert db.query(Payout).one().status == "pending"


def test_returned_from_admin_refunds(admin, db, fake_stripe, paid_order):
    pk = paid_order.delivery["id"]

    assert run_action(admin, "returned", pk).status_code == 302

    assert delivery_status(db, pk) == "returned"
    assert len(fake_stripe.refunds) == 1
    assert db.query(Item).one().is_sold is False


def test_invalid_transition_shows_error_and_changes_nothing(admin, db, fake_stripe, paid_order):
    pk = paid_order.delivery["id"]
    run_action(admin, "delivered", pk)

    response = run_action(admin, "returned", pk)

    assert response.status_code == 400
    assert "Delivered order cannot be returned" in response.text
    assert delivery_status(db, pk) == "delivered"
    assert fake_stripe.refunds == []


def test_draft_delivery_cannot_be_delivered(admin, db, draft_delivery):
    response = run_action(admin, "delivered", draft_delivery["id"])

    assert response.status_code == 400
    assert delivery_status(db, draft_delivery["id"]) == "draft"
    assert db.query(Payout).count() == 0


def test_delivery_action_requires_login(admin_client, db, paid_order):
    response = run_action(admin_client, "delivered", paid_order.delivery["id"])

    assert response.status_code in (302, 303)
    assert "/admin/login" in response.headers["location"]
    assert delivery_status(db, paid_order.delivery["id"]) == "pending"


def test_delivery_cannot_be_edited_or_deleted(admin, paid_order):
    pk = paid_order.delivery["id"]

    assert admin.get(f"/admin/delivery/edit/{pk}", follow_redirects=False).status_code in (403, 404)
    assert admin.delete(f"/admin/delivery/delete?pks={pk}").status_code in (403, 404, 405)
