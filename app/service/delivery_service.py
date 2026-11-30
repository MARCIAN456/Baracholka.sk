"""Zmena stavu doručenia.

Volá sa z Packeta webhooku (reálna integrácia) aj z admin panelu
(manuálna správa doručení, kým Packeta nie je napojená).
"""
import stripe
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.delivery import Delivery, DeliveryStatus
from app.models.payments import OrderStatus, Payout, PayoutStatus


class DeliveryError(Exception):
    pass


class InvalidTransition(DeliveryError):
    pass


class RefundFailed(DeliveryError):
    pass


FINAL_STATUSES = (DeliveryStatus.DELIVERED.value, DeliveryStatus.RETURNED.value)


def _require_paid(delivery: Delivery) -> None:
    if delivery.status == DeliveryStatus.DRAFT.value or not delivery.payment:
        raise InvalidTransition("Delivery is not paid")


def _move(db: Session, delivery: Delivery, new_status: DeliveryStatus, allowed_from: tuple[str, ...]) -> None:
    _require_paid(delivery)
    if delivery.status == new_status.value:
        return
    if delivery.status not in allowed_from:
        raise InvalidTransition(f"Cannot change status from '{delivery.status}' to '{new_status.value}'")
    delivery.status = new_status.value
    db.commit()


def set_in_transit(db: Session, delivery: Delivery) -> None:
    _move(db, delivery, DeliveryStatus.IN_TRANSIT, (DeliveryStatus.PENDING.value,))


def set_ready_for_pickup(db: Session, delivery: Delivery) -> None:
    _move(db, delivery, DeliveryStatus.READY_FOR_PICKUP,
          (DeliveryStatus.PENDING.value, DeliveryStatus.IN_TRANSIT.value))


def mark_delivered(db: Session, delivery: Delivery) -> None:
    """Doručené: platba sa dokončí a predajcovi sa vytvorí výplata (iba raz)."""
    _require_paid(delivery)
    if delivery.status == DeliveryStatus.RETURNED.value:
        raise InvalidTransition("Returned delivery cannot be delivered")

    delivery.status = DeliveryStatus.DELIVERED.value
    delivery.payment.status = OrderStatus.COMPLETED.value

    if not delivery.payment.payout and delivery.item and delivery.item.owner:
        db.add(Payout(
            payment_id=delivery.payment.id,
            seller_id=delivery.item.user_id,
            amount=delivery.payment.amount,
            iban=delivery.item.owner.iban,
            status=PayoutStatus.PENDING.value,
        ))

    db.commit()


def mark_returned(db: Session, delivery: Delivery) -> bool:
    """Vrátené: kupujúcemu sa vrátia peniaze a položka sa znovu zverejní.

    Vráti False, ak už bola platba refundovaná (nič sa nezmení).
    """
    _require_paid(delivery)
    if delivery.payment.status == OrderStatus.REFUNDED.value:
        return False
    if delivery.status == DeliveryStatus.DELIVERED.value:
        raise InvalidTransition("Delivered order cannot be returned")

    try:
        stripe.api_key = settings.STRIPE_SECRET_KEY
        session = stripe.checkout.Session.retrieve(delivery.payment.stripe_session_id)
        if session.payment_intent:
            stripe.Refund.create(payment_intent=session.payment_intent)
    except stripe.error.StripeError as e:
        db.rollback()
        raise RefundFailed(f"Stripe refund error: {e}") from e

    delivery.payment.status = OrderStatus.REFUNDED.value
    delivery.status = DeliveryStatus.RETURNED.value
    if delivery.item:
        delivery.item.is_sold = False
    db.commit()
    return True
