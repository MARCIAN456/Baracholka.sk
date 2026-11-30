import uuid

import pytest
import stripe

from app.models.delivery import Delivery
from app.models.item import Item
from app.models.payments import Payment, Payout
from app.service import delivery_service
from app.service.delivery_service import InvalidTransition, RefundFailed


def get_delivery(db, delivery_json):
    db.expire_all()
    return db.get(Delivery, uuid.UUID(delivery_json["id"]))


def test_full_delivery_flow_creates_payout(db, paid_order):
    delivery = get_delivery(db, paid_order.delivery)

    delivery_service.set_in_transit(db, delivery)
    assert delivery.status == "in_transit"

    delivery_service.set_ready_for_pickup(db, delivery)
    assert delivery.status == "ready_for_pickup"

    delivery_service.mark_delivered(db, delivery)
    assert delivery.status == "delivered"
    assert db.query(Payment).one().status == "completed"
    assert db.query(Payout).one().amount == 400


def test_delivered_twice_creates_one_payout(db, paid_order):
    delivery = get_delivery(db, paid_order.delivery)

    delivery_service.mark_delivered(db, delivery)
    delivery_service.mark_delivered(db, delivery)

    assert db.query(Payout).count() == 1


def test_cannot_go_back_to_in_transit(db, paid_order):
    delivery = get_delivery(db, paid_order.delivery)
    delivery_service.set_ready_for_pickup(db, delivery)

    with pytest.raises(InvalidTransition):
        delivery_service.set_in_transit(db, delivery)


def test_delivered_order_cannot_be_returned(db, fake_stripe, paid_order):
    delivery = get_delivery(db, paid_order.delivery)
    delivery_service.mark_delivered(db, delivery)

    with pytest.raises(InvalidTransition):
        delivery_service.mark_returned(db, delivery)
    assert fake_stripe.refunds == []


def test_returned_order_cannot_be_delivered(db, fake_stripe, paid_order):
    delivery = get_delivery(db, paid_order.delivery)
    delivery_service.mark_returned(db, delivery)

    with pytest.raises(InvalidTransition):
        delivery_service.mark_delivered(db, delivery)
    assert db.query(Payout).count() == 0


def test_unpaid_draft_cannot_change_status(db, draft_delivery):
    delivery = get_delivery(db, draft_delivery)

    for change in (delivery_service.set_in_transit, delivery_service.mark_delivered, delivery_service.mark_returned):
        with pytest.raises(InvalidTransition):
            change(db, delivery)
    assert get_delivery(db, draft_delivery).status == "draft"


def test_returned_refunds_and_relists_item(db, fake_stripe, paid_order):
    delivery = get_delivery(db, paid_order.delivery)

    assert delivery_service.mark_returned(db, delivery) is True
    assert delivery_service.mark_returned(db, delivery) is False

    assert len(fake_stripe.refunds) == 1
    assert delivery.status == "returned"
    assert db.query(Item).one().is_sold is False


def test_refund_error_changes_nothing(db, fake_stripe, paid_order):
    fake_stripe.refund_error = stripe.APIConnectionError("network down")
    delivery = get_delivery(db, paid_order.delivery)

    with pytest.raises(RefundFailed):
        delivery_service.mark_returned(db, delivery)

    assert get_delivery(db, paid_order.delivery).status == "pending"
    assert db.query(Payment).one().status == "paid"
